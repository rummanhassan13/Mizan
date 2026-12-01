import { MAX_RADIUS, MIN_RADIUS, PACKING } from './constants';
import { JAR_SHAPE } from './geometry';

export interface RadiusOptions {
  fillableArea?: number;
  packing?: number;
  min?: number;
  max?: number;
}

/**
 * Radius (design units) of a marble whose engine `size` is a fraction of the
 * jar's fillable area. Discs cover `packing` of the area when sizes sum to 1,
 * so a perfect month looks full. Clamped so tiny marbles stay visible and
 * huge ones still pass the neck.
 */
export function marbleRadius(size: number, opts: RadiusOptions = {}): number {
  const area = opts.fillableArea ?? JAR_SHAPE.fillableArea;
  const packing = opts.packing ?? PACKING;
  const min = opts.min ?? MIN_RADIUS;
  const max = opts.max ?? MAX_RADIUS;
  const s = Number.isFinite(size) && size > 0 ? size : 0;
  const r = Math.sqrt((s * area * packing) / Math.PI);
  return Math.min(max, Math.max(min, r));
}
