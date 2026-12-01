/**
 * The falling-marble simulation, on matter-js, in jar design units.
 *
 * Only marbles in flight are dynamic bodies. Settled marbles are static
 * circles ("obstacles") that new marbles land on; the view draws them from a
 * cached picture. The simulation runs in fixed steps and drops on a fixed
 * step schedule, so the same inputs always give the same resting positions.
 *
 * No React or Skia here: it runs in Jest.
 */
import Matter from 'matter-js';
import type { MarbleKind } from '../engine/types';
import { CALM_SPEED, DROP_INTERVAL_STEPS, MAX_BODY_STEPS, STEP_MS } from './constants';
import { JAR_SHAPE, type JarShape, jarContainsDisc } from './geometry';
import { hashUnit } from './hash';
import { shouldFreeze } from './plan';

const { Bodies, Body, Composite, Engine, Events } = Matter;

/** A marble to drop. */
export interface DropSpec {
  id: string;
  r: number;
  kind: MarbleKind;
}

/** First contact of a falling marble: drives the clink and haptic tap. */
export interface LandEvent {
  id: string;
  kind: MarbleKind;
  /** Impact speed in design units per step; louder clinks for harder hits. */
  speed: number;
  x: number;
  y: number;
}

/** A marble that has come to rest (it is now a static obstacle). */
export interface FreezeEvent {
  id: string;
  x: number;
  y: number;
  /**
   * True if the body ended up outside the jar (a rare tunnelling glitch);
   * the caller should re-place it by packing.
   */
  escaped: boolean;
}

export interface StepEvents {
  landed: LandEvent[];
  frozen: FreezeEvent[];
}

/** A body in flight, for drawing. */
export interface ActiveBody {
  id: string;
  kind: MarbleKind;
  x: number;
  y: number;
  r: number;
  angle: number;
}

interface Flying {
  body: Matter.Body;
  spec: DropSpec;
  calm: number;
  age: number;
  landed: boolean;
}

const WALL = 28;
/** Spawn height: centre sits this far above the rim (negative y is above the jar box). */
const SPAWN_GAP = 10;

/** Material per kind: slipped marbles fall heavier, with a dull, low bounce. */
function material(kind: MarbleKind) {
  if (kind === 'slipped') return { density: 0.004, restitution: 0.04, frictionAir: 0.006, vy: 1.6 };
  if (kind === 'intended') return { density: 0.0007, restitution: 0.18, frictionAir: 0.03, vy: 0.2 };
  if (kind === 'moon') return { density: 0.0012, restitution: 0.1, frictionAir: 0.025, vy: 0.3 };
  return { density: 0.001, restitution: 0.22, frictionAir: 0.022, vy: 0.4 };
}

export class JarPhysics {
  private engine: Matter.Engine;
  private flying = new Map<string, Flying>();
  private obstacles = new Map<string, Matter.Body>();
  private queue: DropSpec[] = [];
  private steps = 0;
  private nextDropAt = 0;
  private acc = 0;
  private pending: StepEvents = { landed: [], frozen: [] };
  private readonly collisionHandler = (e: Matter.IEventCollision<Matter.Engine>) => this.onCollision(e);

  constructor(private shape: JarShape = JAR_SHAPE) {
    this.engine = Engine.create({ enableSleeping: true, positionIterations: 8, velocityIterations: 6 });
    this.engine.gravity.y = 1;
    this.engine.gravity.scale = 0.001;
    Composite.add(this.engine.world, this.walls());
    Events.on(this.engine, 'collisionStart', this.collisionHandler);
  }

  /** Static wall segments along the inner glass, open at the top. */
  private walls(): Matter.Body[] {
    const chain = this.shape.innerChain;
    const out: Matter.Body[] = [];
    for (let i = 0; i < chain.length - 1; i++) {
      const a = chain[i];
      const b = chain[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      if (len < 1e-6) continue;
      // Outward normal: the chain runs clockwise on screen, so outside is to the left (dy, -dx).
      const nx = dy / len;
      const ny = -dx / len;
      const cx = (a.x + b.x) / 2 + (nx * WALL) / 2;
      const cy = (a.y + b.y) / 2 + (ny * WALL) / 2;
      out.push(
        Bodies.rectangle(cx, cy, len + 2, WALL, {
          isStatic: true,
          angle: Math.atan2(dy, dx),
          friction: 0.1,
          restitution: 0.2,
          label: 'wall',
        }),
      );
    }
    return out;
  }

  private onCollision(e: Matter.IEventCollision<Matter.Engine>) {
    for (const pair of e.pairs) {
      for (const body of [pair.bodyA, pair.bodyB]) {
        const f = this.flying.get(body.label);
        if (!f || f.body !== body || f.landed) continue;
        f.landed = true;
        this.pending.landed.push({
          id: f.spec.id,
          kind: f.spec.kind,
          speed: body.speed,
          x: body.position.x,
          y: body.position.y,
        });
      }
    }
  }

  /** Adds a settled marble that falling marbles can land on. */
  addObstacle(id: string, x: number, y: number, r: number) {
    this.removeObstacle(id);
    const body = Bodies.circle(x, y, r, { isStatic: true, label: `obstacle:${id}`, friction: 0.08, restitution: 0.2 });
    this.obstacles.set(id, body);
    Composite.add(this.engine.world, body);
  }

  /** Removes a settled marble (undo), or a falling one if it is still in flight. */
  removeObstacle(id: string) {
    const body = this.obstacles.get(id);
    if (body) {
      Composite.remove(this.engine.world, body);
      this.obstacles.delete(id);
    }
  }

  /** Cancels a marble that is queued or in flight (for example after an undo). */
  cancel(id: string) {
    this.queue = this.queue.filter((q) => q.id !== id);
    const f = this.flying.get(id);
    if (f) {
      Composite.remove(this.engine.world, f.body);
      this.flying.delete(id);
    }
  }

  /** Queues a marble to drop from the neck. Drops are spaced on a fixed step schedule. */
  enqueue(spec: DropSpec) {
    if (this.flying.has(spec.id) || this.queue.some((q) => q.id === spec.id)) return;
    this.queue.push(spec);
  }

  /** Bodies in flight plus queued drops. */
  get activeCount(): number {
    return this.flying.size + this.queue.length;
  }

  /** True when nothing is falling or waiting to fall. */
  get idle(): boolean {
    return this.activeCount === 0;
  }

  /** Has the id been queued or is it falling? */
  isActive(id: string): boolean {
    return this.flying.has(id) || this.queue.some((q) => q.id === id);
  }

  private spawnPoint(spec: DropSpec) {
    const { left, right, top } = this.shape.neck;
    const room = Math.max(0, (right - left) / 2 - spec.r - 2);
    const x = (left + right) / 2 + (hashUnit(spec.id, 'spawn') - 0.5) * room * 1.2;
    return { x, y: top - spec.r - SPAWN_GAP };
  }

  private spawnIfReady() {
    if (!this.queue.length || this.steps < this.nextDropAt) return;
    const spec = this.queue[0];
    const p = this.spawnPoint(spec);
    for (const f of this.flying.values()) {
      const d = Math.hypot(f.body.position.x - p.x, f.body.position.y - p.y);
      if (d < f.spec.r + spec.r + 2) return; // wait until the spawn point is clear
    }
    this.queue.shift();
    const m = material(spec.kind);
    const body = Bodies.circle(p.x, p.y, spec.r, {
      label: spec.id,
      density: m.density,
      restitution: m.restitution,
      frictionAir: m.frictionAir,
      friction: 0.06,
      frictionStatic: 0.4,
      slop: 0.02,
      sleepThreshold: 45,
    });
    Body.setVelocity(body, { x: (hashUnit(spec.id, 'vx') - 0.5) * 0.4, y: m.vy });
    Composite.add(this.engine.world, body);
    this.flying.set(spec.id, { body, spec, calm: 0, age: 0, landed: false });
    this.nextDropAt = this.steps + DROP_INTERVAL_STEPS;
  }

  /** Advances one fixed step. */
  step(): StepEvents {
    this.spawnIfReady();
    for (const f of this.flying.values()) {
      // A terminal velocity below the radius keeps small marbles from passing through others.
      const max = Math.max(1.5, f.spec.r * 0.9);
      const v = f.body.velocity;
      const speed = Math.hypot(v.x, v.y);
      if (speed > max) Body.setVelocity(f.body, { x: (v.x / speed) * max, y: (v.y / speed) * max });
    }
    Engine.update(this.engine, STEP_MS);
    this.steps += 1;

    for (const [id, f] of this.flying) {
      f.age += 1;
      f.calm = f.body.speed < CALM_SPEED ? f.calm + 1 : 0;
      const settled = shouldFreeze({
        sleeping: f.body.isSleeping,
        speed: f.body.speed,
        calmSteps: f.calm,
        ageSteps: f.age,
      });
      // A body that never touched anything is only frozen by the age limit.
      if (!settled || (!f.landed && f.age < MAX_BODY_STEPS)) continue;
      const { x, y } = f.body.position;
      Composite.remove(this.engine.world, f.body);
      this.flying.delete(id);
      const escaped = !jarContainsDisc(x, y, f.spec.r * 0.85, this.shape);
      if (!escaped) this.addObstacle(id, x, y, f.spec.r);
      this.pending.frozen.push({ id, x, y, escaped });
    }

    const out = this.pending;
    this.pending = { landed: [], frozen: [] };
    return out;
  }

  /**
   * Advances by wall-clock time using fixed steps (at most `maxSteps` per
   * call so a long frame never stalls the UI). Returns all events.
   */
  advance(ms: number, maxSteps = 4): StepEvents {
    this.acc = Math.min(this.acc + Math.max(0, ms), STEP_MS * maxSteps);
    const all: StepEvents = { landed: [], frozen: [] };
    while (this.acc >= STEP_MS) {
      this.acc -= STEP_MS;
      const e = this.step();
      all.landed.push(...e.landed);
      all.frozen.push(...e.frozen);
    }
    return all;
  }

  /** Steps until idle (or the step limit); for tests and instant placement. */
  runUntilIdle(maxSteps = 120 * 30): StepEvents {
    const all: StepEvents = { landed: [], frozen: [] };
    for (let i = 0; i < maxSteps && !this.idle; i++) {
      const e = this.step();
      all.landed.push(...e.landed);
      all.frozen.push(...e.frozen);
    }
    return all;
  }

  /** Marbles in flight, for drawing. */
  activeBodies(): ActiveBody[] {
    const out: ActiveBody[] = [];
    for (const f of this.flying.values()) {
      out.push({
        id: f.spec.id,
        kind: f.spec.kind,
        x: f.body.position.x,
        y: f.body.position.y,
        r: f.spec.r,
        angle: f.body.angle,
      });
    }
    return out;
  }

  /** Releases the world. */
  dispose() {
    Events.off(this.engine, 'collisionStart', this.collisionHandler);
    Composite.clear(this.engine.world, false, true);
    Engine.clear(this.engine);
    this.flying.clear();
    this.obstacles.clear();
    this.queue = [];
  }
}
