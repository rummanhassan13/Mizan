/**
 * Etched category symbols, so colour is never the only signal.
 * Each glyph is an SVG path in unit space (fits inside a circle of radius 1,
 * centred on 0,0) and is meant to be stroked, not filled.
 * Geometry only: no images of living beings.
 */
import type { CategoryKey } from '../engine/types';

const f = (v: number) => (Math.round(v * 1000) / 1000).toString();

/** Eight-point star (two overlapping squares), outline of the union. */
export function eightPointStar(outer = 0.86): string {
  const inner = (outer * Math.cos(Math.PI / 4)) / Math.cos(Math.PI / 8);
  const pts: string[] = [];
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / 8;
    pts.push(`${i === 0 ? 'M' : 'L'}${f(r * Math.cos(a))} ${f(r * Math.sin(a))}`);
  }
  return `${pts.join(' ')} Z`;
}

function circlePath(cx: number, cy: number, r: number): string {
  return `M${f(cx + r)} ${f(cy)} A${f(r)} ${f(r)} 0 1 1 ${f(cx - r)} ${f(cy)} A${f(r)} ${f(r)} 0 1 1 ${f(cx + r)} ${f(cy)} Z`;
}

/** Two interlocking rings: rights between people. */
export const TWO_RINGS = `${circlePath(-0.3, 0, 0.46)} ${circlePath(0.3, 0, 0.46)}`;

/** A water drop: the body as amanah. */
export const DROP =
  'M0 -0.82 C0.18 -0.46 0.54 -0.12 0.54 0.24 A0.54 0.54 0 0 1 -0.54 0.24 C-0.54 -0.12 -0.18 -0.46 0 -0.82 Z';

/** An open book seen as a chevron of two pages with a spine: knowledge. */
export const OPEN_BOOK =
  'M-0.8 -0.52 L0 -0.18 L0.8 -0.52 L0.8 0.28 L0 0.6 L-0.8 0.28 Z M0 -0.18 L0 0.6';

/** Unit-space glyph path for each category. */
export const CATEGORY_GLYPHS: Record<CategoryKey, string> = {
  huquq_allah: eightPointStar(),
  huquq_ibad: TWO_RINGS,
  body: DROP,
  ilm: OPEN_BOOK,
};

/** Every number in an SVG path string, for bounds checks in tests. */
export function pathNumbers(path: string): number[] {
  return (path.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number);
}
