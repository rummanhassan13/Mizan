import type { JarRecord } from '../../db/types';

/**
 * Pure layout for the "Sent ahead" shelf: sealed jars grouped by year into
 * twelve arched niches, the open jar in its month's niche, and the geometry
 * of the carved-wood board (arches, planks, grain). No React here.
 */

export type ShelfMode = 'gregorian' | 'hijri';

/** The shape `useShelf()` returns (src/store ShelfYear), repeated so this file stays store-free. */
export interface ShelfYearInput {
  mode: ShelfMode;
  year: number;
  jars: readonly JarRecord[];
}

export type NicheKind = 'sealed' | 'current' | 'empty';

export interface Niche {
  /** 1..12 */
  month: number;
  /** `2026-12` or `1448-07`. */
  periodKey: string;
  kind: NicheKind;
  /** The sealed jar in this niche (kind `sealed`). */
  jar: JarRecord | null;
}

export interface ShelfSection {
  mode: ShelfMode;
  year: number;
  /** The year the open jar belongs to (same calendar). */
  isCurrentYear: boolean;
  /** Always twelve niches, month 1 first. */
  niches: Niche[];
  sealedCount: number;
}

export interface CurrentJarRef {
  periodKey: string;
  mode: ShelfMode;
}

export const MONTHS_PER_YEAR = 12;

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Year and month of a `YYYY-MM` period key, or null when it is not one. */
export function parsePeriodKey(key: string): { year: number; month: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(key);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (month < 1 || month > 12) return null;
  return { year, month };
}

export const periodKeyOf = (year: number, month: number): string => `${year}-${pad2(month)}`;

/**
 * Shelf sections, newest year first. The open jar's year is always shown
 * (first), even before anything is sealed, so a new user sees where their
 * first jar will go. Months without a jar are plain empty niches: nothing
 * marks a month as missed.
 */
export function buildShelfSections(
  shelf: readonly ShelfYearInput[],
  current: CurrentJarRef | null,
): ShelfSection[] {
  const cur = current ? parsePeriodKey(current.periodKey) : null;
  const groups: ShelfYearInput[] = shelf.filter((g) => g.jars.some((j) => j.sealedAt));
  if (current && cur) {
    const i = groups.findIndex((g) => g.mode === current.mode && g.year === cur.year);
    const own = i >= 0 ? groups.splice(i, 1)[0] : { mode: current.mode, year: cur.year, jars: [] };
    groups.unshift(own);
  }

  return groups.map((g) => {
    const isCurrentYear = !!current && !!cur && g.mode === current.mode && g.year === cur.year;
    const byKey = new Map<string, JarRecord>();
    for (const j of g.jars) if (j.sealedAt) byKey.set(j.periodKey, j);
    const niches: Niche[] = [];
    for (let month = 1; month <= MONTHS_PER_YEAR; month++) {
      const periodKey = periodKeyOf(g.year, month);
      const jar = byKey.get(periodKey) ?? null;
      const kind: NicheKind = jar
        ? 'sealed'
        : isCurrentYear && current?.periodKey === periodKey
          ? 'current'
          : 'empty';
      niches.push({ month, periodKey, kind, jar });
    }
    return { mode: g.mode, year: g.year, isCurrentYear, niches, sealedCount: byKey.size };
  });
}

/** True when nothing has been sealed yet (the empty-state copy shows). */
export function shelfIsEmpty(shelf: readonly ShelfYearInput[]): boolean {
  return !shelf.some((g) => g.jars.some((j) => j.sealedAt));
}

// Board geometry -------------------------------------------------------------

export interface BoardGeometry {
  columns: number;
  rows: number;
  /** Outer width of the board. */
  width: number;
  /** Wood frame around the niches. */
  frame: number;
  gap: number;
  nicheWidth: number;
  nicheHeight: number;
  /** Height of the plank each row of niches stands on. */
  plank: number;
  /** Height of one row: niche, plank and the gap below it. */
  rowHeight: number;
  height: number;
}

/** Niches narrower than this get a three-column board. */
export const MIN_NICHE_WIDTH = 70;

/**
 * Board geometry for a content width: four niches a row when they fit at
 * least MIN_NICHE_WIDTH wide, otherwise three (twelve divides by both).
 */
export function boardGeometry(width: number): BoardGeometry {
  const w = Math.max(0, width);
  const frame = Math.round(Math.min(14, Math.max(8, w * 0.03)));
  const gap = Math.round(Math.min(12, Math.max(6, w * 0.022)));
  const nicheFor = (cols: number) => (w - frame * 2 - gap * (cols - 1)) / cols;
  const columns = nicheFor(4) >= MIN_NICHE_WIDTH ? 4 : 3;
  const nicheWidth = Math.max(0, Math.floor(nicheFor(columns)));
  const nicheHeight = Math.round(nicheWidth * 1.42);
  const plank = Math.max(8, Math.round(nicheWidth * 0.12));
  const rows = Math.ceil(MONTHS_PER_YEAR / columns);
  const rowHeight = nicheHeight + plank + gap;
  return {
    columns,
    rows,
    width: w,
    frame,
    gap,
    nicheWidth,
    nicheHeight,
    plank,
    rowHeight,
    height: frame + rows * rowHeight + frame - gap,
  };
}

export interface NicheBox {
  index: number;
  row: number;
  column: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Where niche `index` (0-based month) sits on the board. Columns run from
 * the start edge; in an RTL layout the caller mirrors x (see mirrorX).
 */
export function nicheBox(g: BoardGeometry, index: number): NicheBox {
  const row = Math.floor(index / g.columns);
  const column = index % g.columns;
  const x = g.frame + column * (g.nicheWidth + g.gap);
  const y = g.frame + row * g.rowHeight;
  return { index, row, column, x, y, width: g.nicheWidth, height: g.nicheHeight };
}

/** Mirrors a box's x for right-to-left layouts, so January sits at the start edge. */
export function mirrorX(g: BoardGeometry, box: NicheBox, rtl: boolean): NicheBox {
  return rtl ? { ...box, x: g.width - box.x - box.width } : box;
}

/** Top of the plank under row `row`. */
export function plankTop(g: BoardGeometry, row: number): number {
  return g.frame + row * g.rowHeight + g.nicheHeight;
}

const f = (n: number) => String(Math.round(n * 100) / 100);

/**
 * A pointed (two-centred) mihrab arch over a rectangle, as an SVG path.
 * The arch springs at `spring` × width below the apex.
 */
export function archPath(x: number, y: number, width: number, height: number, spring = 0.55): string {
  const s = Math.min(height, width * spring);
  const r = width * 0.78;
  const mid = x + width / 2;
  return [
    `M${f(x)} ${f(y + height)}`,
    `L${f(x)} ${f(y + s)}`,
    `A${f(r)} ${f(r)} 0 0 1 ${f(mid)} ${f(y)}`,
    `A${f(r)} ${f(r)} 0 0 1 ${f(x + width)} ${f(y + s)}`,
    `L${f(x + width)} ${f(y + height)}`,
    'Z',
  ].join(' ');
}

/** Deterministic 0..1 sequence from a seed (mulberry32), for the wood grain. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Gentle wavy grain lines across a board, as SVG paths (stroke them faintly).
 * Same seed and size, same grain.
 */
export function grainPaths(width: number, height: number, seed: number, lines = 9): string[] {
  const rand = seeded(seed);
  const out: string[] = [];
  const step = height / (lines + 1);
  for (let i = 1; i <= lines; i++) {
    const y = step * i + (rand() - 0.5) * step * 0.6;
    const amp = step * (0.12 + rand() * 0.2);
    const segs = 4;
    const seg = width / segs;
    let d = `M0 ${f(y)}`;
    for (let k = 0; k < segs; k++) {
      const cx = seg * k + seg / 2;
      const cy = y + (k % 2 === 0 ? -amp : amp);
      d += ` Q${f(cx)} ${f(cy)} ${f(seg * (k + 1))} ${f(y)}`;
    }
    out.push(d);
  }
  return out;
}

// Wood tones ----------------------------------------------------------------

export interface WoodTones {
  /** The board face. */
  panel: string;
  /** Lower edge of the board's gradient. */
  panelShade: string;
  /** The recessed niche. */
  niche: string;
  /** Lighter back wall at the top of the niche. */
  nicheLight: string;
  /** Plank top. */
  plank: string;
  /** Plank front edge. */
  plankEdge: string;
  /** Grain lines (draw at low opacity). */
  grain: string;
}

/** Carved walnut by day, darker cedar under the night sky. Geometry and colour only. */
export function woodTones(scheme: 'light' | 'dark'): WoodTones {
  return scheme === 'dark'
    ? {
        panel: '#4A3424',
        panelShade: '#35241A',
        niche: '#1E1510',
        nicheLight: '#2C1F16',
        plank: '#5C4130',
        plankEdge: '#2A1C13',
        grain: '#7A5A43',
      }
    : {
        panel: '#9A6B48',
        panelShade: '#7E5538',
        niche: '#4A3122',
        nicheLight: '#5E3F2C',
        plank: '#B07D57',
        plankEdge: '#6A452D',
        grain: '#6E4A31',
      };
}
