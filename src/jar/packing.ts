/**
 * Deterministic packing: places marbles where they would come to rest
 * without running physics. Used for reduced motion, for the first open of a
 * month with no saved positions, and for overflow beyond the active-body cap.
 *
 * Each marble is "dropped" down many vertical lines; on each line it stops on
 * the first marble it touches or on the glass, and the deepest resting spot
 * wins. Ties go to a spot near an id-derived preferred x, so the pile looks
 * natural but is identical for the same inputs.
 */
import { JAR_SHAPE, type JarShape, verticalInterval } from './geometry';
import { hashUnit } from './hash';

export interface Disc {
  id: string;
  x: number;
  y: number;
  r: number;
}

export interface PackItem {
  id: string;
  r: number;
}

const TIE = 0.5;
/**
 * Equal discs dropped "deepest first" form a perfect lattice, which looks
 * machine-made. Each candidate's depth gets a small id-derived bonus (a
 * fraction of the radius), so some marbles rest a little higher, on one
 * neighbour, the way real marbles do.
 */
const JITTER = 0.45;

/** A small spatial index of discs in vertical buckets, for "what is below x?" queries. */
class Columns {
  private buckets = new Map<number, Disc[]>();
  constructor(private width: number) {}

  add(d: Disc) {
    const k = Math.floor(d.x / this.width);
    const b = this.buckets.get(k);
    if (b) b.push(d);
    else this.buckets.set(k, [d]);
  }

  /** Highest centre y (smallest) at which a disc of radius r falling at x first touches a disc. */
  contactY(x: number, r: number, reach: number): number {
    let best = Infinity;
    const k0 = Math.floor((x - reach) / this.width);
    const k1 = Math.floor((x + reach) / this.width);
    for (let k = k0; k <= k1; k++) {
      const b = this.buckets.get(k);
      if (!b) continue;
      for (const d of b) {
        const R = r + d.r;
        const dx = x - d.x;
        if (Math.abs(dx) >= R) continue;
        const y = d.y - Math.sqrt(R * R - dx * dx);
        if (y < best) best = y;
      }
    }
    return best;
  }
}

/**
 * Places `items` in order on top of `existing` discs. Returns only the new
 * discs, in the same order as `items`. Pure and deterministic.
 */
export function packDiscs(existing: readonly Disc[], items: readonly PackItem[], shape: JarShape = JAR_SHAPE): Disc[] {
  let maxR = 1;
  for (const d of existing) maxR = Math.max(maxR, d.r);
  for (const it of items) maxR = Math.max(maxR, it.r);
  const cols = new Columns(Math.max(8, 2 * maxR));
  existing.forEach((d) => cols.add(d));

  const regions = [shape.body, shape.neckColumn];
  const out: Disc[] = [];

  for (const item of items) {
    const r = item.r;
    const xmin = shape.body.minX + r;
    const xmax = shape.body.maxX - r;
    const pref = xmin + hashUnit(item.id, 'pack') * Math.max(0, xmax - xmin);
    const step = Math.max(0.75, r * 0.4);
    const n = Math.max(1, Math.ceil((xmax - xmin) / step));
    let best: { x: number; y: number; score: number } | null = null;

    for (let i = 0; i <= n; i++) {
      const x = xmin + ((xmax - xmin) * i) / n;
      const stop = cols.contactY(x, r, r + maxR);
      for (const region of regions) {
        const iv = verticalInterval(region, x, r);
        if (!iv) continue;
        const y = Math.min(stop, iv.hi);
        if (y < iv.lo - 1e-6) continue;
        const score = y + hashUnit(item.id, `j${i}`) * JITTER * r;
        if (
          !best ||
          score > best.score + TIE ||
          (Math.abs(score - best.score) <= TIE && Math.abs(x - pref) < Math.abs(best.x - pref))
        ) {
          best = { x, y, score };
        }
      }
    }

    if (!best) {
      // The jar is overflowing: heap the marble on top, centred in the neck.
      const half = Math.max(0, (shape.neck.right - shape.neck.left) / 2 - r);
      const x = (shape.neck.left + shape.neck.right) / 2 + (hashUnit(item.id, 'heap') - 0.5) * half;
      const stop = cols.contactY(x, r, r + maxR);
      best = { x, y: Math.min(stop, shape.innerBottom - r), score: 0 };
    }

    const disc: Disc = { id: item.id, x: best.x, y: best.y, r };
    cols.add(disc);
    out.push(disc);
  }
  return out;
}
