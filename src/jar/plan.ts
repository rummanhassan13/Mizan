/**
 * Bookkeeping decisions for the jar view, kept pure so they can be tested:
 * which marbles are new, which were removed or repented, which arrivals
 * drop with physics and which are packed, and when a body counts as settled.
 */
import type { Marble, MarbleKind } from '../engine/types';
import { CALM_SPEED, CALM_STEPS, DROP_TAIL, JAR_H, JAR_W, MAX_ACTIVE, MAX_BODY_STEPS } from './constants';
import type { Disc } from './packing';

/** A settled marble position in jar design units (size-independent). */
export interface Placement {
  x: number;
  y: number;
}

/** Saved positions keyed by marble id. */
export type Positions = Record<string, Placement>;

export interface Reconciled {
  /** Marbles with a position already (kept from this session or saved). */
  known: Marble[];
  /** Marbles that need a position, in arrival order (moons last). */
  fresh: Marble[];
  /** Ids the view had that are no longer in the jar (undo). */
  removed: string[];
  /** Ids that were slipped last time and are tawbah now: play the transformation. */
  repented: string[];
}

/**
 * Compares the marbles now in the jar with what the view showed before.
 * `prevKinds` is the kind of each marble at the last reconcile (empty on
 * first mount, so nothing animates on open); `isPlaced` says whether an id
 * already has a position or is in flight.
 */
export function reconcile(
  prevKinds: ReadonlyMap<string, MarbleKind>,
  next: readonly Marble[],
  isPlaced: (id: string) => boolean,
): Reconciled {
  const nextIds = new Set(next.map((m) => m.id));
  const known: Marble[] = [];
  const fresh: Marble[] = [];
  const repented: string[] = [];
  for (const m of next) {
    if (isPlaced(m.id)) {
      known.push(m);
      if (prevKinds.get(m.id) === 'slipped' && m.kind === 'tawbah') repented.push(m.id);
    } else {
      fresh.push(m);
    }
  }
  const removed = [...prevKinds.keys()].filter((id) => !nextIds.has(id));
  return { known, fresh: arrivalOrder(fresh), removed, repented };
}

/**
 * Updates the set of marbles playing the tawbah transformation after a
 * reconcile: drops any that are no longer tawbah marbles and adds the newly
 * repented ones with their starting (slipped) look. Returns `prev` itself
 * when nothing changed, so React can skip the update.
 */
export function nextTransforming<V>(
  prev: Readonly<Record<string, V>>,
  isTawbah: (id: string) => boolean,
  repented: readonly string[],
  fromVisual: (id: string) => V | undefined,
): Record<string, V> {
  let next = prev as Record<string, V>;
  for (const id of Object.keys(prev)) {
    if (!isTawbah(id)) {
      if (next === prev) next = { ...prev };
      delete next[id];
    }
  }
  for (const id of repented) {
    const v = fromVisual(id);
    if (v === undefined) continue;
    if (next === prev) next = { ...prev };
    next[id] = v;
  }
  return next;
}

/** Keeps the engine's chronological order but lets moon marbles arrive last, on top. */
export function arrivalOrder(marbles: readonly Marble[]): Marble[] {
  return [...marbles.filter((m) => m.kind !== 'moon'), ...marbles.filter((m) => m.kind === 'moon')];
}

export interface ArrivalPlan {
  /** Placed instantly by deterministic packing (and faded in). */
  pack: Marble[];
  /** Dropped from the neck and simulated. */
  drop: Marble[];
}

export interface ArrivalOptions {
  reducedMotion: boolean;
  /** Bodies already being simulated. */
  activeNow?: number;
  maxActive?: number;
  dropTail?: number;
}

/**
 * Splits new marbles into dropped and packed. Reduced motion packs all.
 * If more arrive than the active-body budget allows (a full month opened
 * without saved positions), all but the newest few are packed; those few
 * still drop so the day's deeds are seen landing.
 */
export function planArrivals(fresh: readonly Marble[], opts: ArrivalOptions): ArrivalPlan {
  const ordered = arrivalOrder(fresh);
  if (opts.reducedMotion) return { pack: ordered, drop: [] };
  const budget = Math.max(0, (opts.maxActive ?? MAX_ACTIVE) - (opts.activeNow ?? 0));
  if (ordered.length <= budget) return { pack: [], drop: ordered };
  const tail = Math.min(opts.dropTail ?? DROP_TAIL, budget);
  const cut = ordered.length - tail;
  return { pack: ordered.slice(0, cut), drop: ordered.slice(cut) };
}

export interface BodyState {
  /** matter-js put the body to sleep. */
  sleeping: boolean;
  speed: number;
  /** Consecutive steps below CALM_SPEED. */
  calmSteps: number;
  /** Steps since the body was spawned. */
  ageSteps: number;
}

/** True once a simulated marble should be frozen into the static layer. */
export function shouldFreeze(s: BodyState): boolean {
  if (s.sleeping) return true;
  if (s.speed < CALM_SPEED && s.calmSteps >= CALM_STEPS) return true;
  return s.ageSteps >= MAX_BODY_STEPS;
}

/** Drops saved positions that are not finite numbers or lie far outside the jar box. */
export function sanitizePositions(saved: Readonly<Positions> | undefined | null): Positions {
  const out: Positions = {};
  if (!saved) return out;
  for (const [id, p] of Object.entries(saved)) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    if (p.x < -JAR_W * 0.25 || p.x > JAR_W * 1.25 || p.y < -JAR_H * 0.5 || p.y > JAR_H * 1.1) continue;
    out[id] = { x: p.x, y: p.y };
  }
  return out;
}

/**
 * The marble under a tap, or null. Among overlapping candidates the one whose
 * centre is closest (relative to its size) wins; later discs win exact ties,
 * since they are drawn on top.
 */
export function hitTest(discs: Iterable<Disc>, x: number, y: number, slop = 4): string | null {
  let bestId: string | null = null;
  let bestScore = Infinity;
  for (const d of discs) {
    const dist = Math.hypot(x - d.x, y - d.y);
    if (dist > d.r + slop) continue;
    const score = dist / Math.max(d.r, 1);
    if (score <= bestScore) {
      bestScore = score;
      bestId = d.id;
    }
  }
  return bestId;
}

/**
 * A string that changes only when something drawn about the marbles changes
 * (ids, kinds, sizes, colours). Lets the view ignore a new array with the
 * same content, so a parent re-render never re-bakes the jar.
 */
export function marbleContentKey(marbles: readonly Marble[]): string {
  return marbles.map((m) => `${m.id}|${m.kind}|${m.size}|${m.categoryKey}|${m.shade}`).join('\n');
}

/** Rounds positions for storage (0.01 design units is far below a pixel). */
export function roundPositions(p: Readonly<Positions>): Positions {
  const out: Positions = {};
  for (const [id, q] of Object.entries(p)) out[id] = { x: Math.round(q.x * 100) / 100, y: Math.round(q.y * 100) / 100 };
  return out;
}
