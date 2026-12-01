/**
 * Static placement of a whole jar (MiniJar, share cards, previews): saved
 * positions first, the rest packed deterministically on top. Pure.
 */
import type { Marble } from '../engine/types';
import { packDiscs } from './packing';
import { arrivalOrder, type Positions, sanitizePositions } from './plan';
import { marbleRadius } from './radius';

/** A marble with its centre and radius in jar design units, ready to draw. */
export interface PlacedMarble {
  marble: Marble;
  x: number;
  y: number;
  r: number;
}

/** Places every marble: saved positions are kept; marbles without one are packed. */
export function placeMarbles(marbles: readonly Marble[], positions?: Readonly<Positions> | null): PlacedMarble[] {
  const saved = sanitizePositions(positions);
  const placed: PlacedMarble[] = [];
  const missing: Marble[] = [];
  for (const m of marbles) {
    const p = saved[m.id];
    if (p) placed.push({ marble: m, x: p.x, y: p.y, r: marbleRadius(m.size) });
    else missing.push(m);
  }
  if (missing.length) {
    const ordered = arrivalOrder(missing);
    const discs = packDiscs(
      placed.map((p) => ({ id: p.marble.id, x: p.x, y: p.y, r: p.r })),
      ordered.map((m) => ({ id: m.id, r: marbleRadius(m.size) })),
    );
    discs.forEach((d, i) => placed.push({ marble: ordered[i], x: d.x, y: d.y, r: d.r }));
  }
  return placed;
}
