/**
 * Conversion between the store's saved marble positions (rows with
 * `marbleId`, `x`, `y`, `angle`) and the jar view's `Positions` map.
 * Both use jar design units, so values pass through unchanged.
 */

export interface StoredPosition {
  marbleId: string;
  x: number;
  y: number;
  angle: number;
}

export type PositionMap = Record<string, { x: number; y: number }>;

export function toPositionMap(rows: readonly StoredPosition[]): PositionMap {
  const out: PositionMap = {};
  for (const r of rows) {
    if (Number.isFinite(r.x) && Number.isFinite(r.y)) out[r.marbleId] = { x: r.x, y: r.y };
  }
  return out;
}

/** Rows for saveMarblePositions; keeps any angle stored before for the same marble. */
export function toStoredPositions(
  positions: Readonly<PositionMap>,
  previous: readonly StoredPosition[] = [],
): StoredPosition[] {
  const angles = new Map(previous.map((p) => [p.marbleId, p.angle]));
  return Object.keys(positions)
    .sort()
    .filter((id) => Number.isFinite(positions[id].x) && Number.isFinite(positions[id].y))
    .map((id) => ({ marbleId: id, x: positions[id].x, y: positions[id].y, angle: angles.get(id) ?? 0 }));
}

/** True when two position maps hold the same marbles at the same places (skip redundant writes). */
export function samePositions(a: Readonly<PositionMap>, b: Readonly<PositionMap>): boolean {
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  return ka.every((k) => b[k] !== undefined && b[k].x === a[k].x && b[k].y === a[k].y);
}
