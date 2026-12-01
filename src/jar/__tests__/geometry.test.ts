import { JAR_CX, JAR_H, JAR_W, MAX_RADIUS, MIN_RADIUS, PACKING } from '../constants';
import {
  JAR_SHAPE,
  archPath,
  fitContain,
  jarContainsDisc,
  makeRegion,
  polygonArea,
  regionContainsDisc,
  signedArea,
  unfit,
  verticalInterval,
} from '../geometry';
import { marbleRadius } from '../radius';

function isConvex(points: { x: number; y: number }[]): boolean {
  let sign = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const c = points[(i + 2) % points.length];
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(cross) < 1e-9) continue;
    const s = Math.sign(cross);
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}

describe('jar shape', () => {
  it('is symmetric about the centre line', () => {
    const xs = JAR_SHAPE.inner.map((p) => p.x);
    expect(Math.min(...xs) + Math.max(...xs)).toBeCloseTo(2 * JAR_CX, 6);
  });

  it('stays inside the jar box', () => {
    for (const p of [...JAR_SHAPE.outer, ...JAR_SHAPE.inner]) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(JAR_W);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(JAR_H);
    }
  });

  it('has an inner outline inside the outer one', () => {
    expect(polygonArea(JAR_SHAPE.inner)).toBeLessThan(polygonArea(JAR_SHAPE.outer));
  });

  it('runs clockwise on screen, which the physics walls rely on', () => {
    expect(signedArea(JAR_SHAPE.inner)).toBeGreaterThan(0);
  });

  it('uses convex regions for packing', () => {
    expect(isConvex(JAR_SHAPE.body.points)).toBe(true);
    expect(isConvex(JAR_SHAPE.neckColumn.points)).toBe(true);
  });

  it('has a fillable area below the shoulder that is most of the jar', () => {
    const inner = polygonArea(JAR_SHAPE.inner);
    expect(JAR_SHAPE.fillableArea).toBeGreaterThan(inner * 0.75);
    expect(JAR_SHAPE.fillableArea).toBeLessThan(inner);
    expect(JAR_SHAPE.fillLineY).toBeGreaterThan(JAR_SHAPE.neck.bottom);
  });

  it('produces SVG paths', () => {
    expect(JAR_SHAPE.outerPath.startsWith('M')).toBe(true);
    expect(JAR_SHAPE.innerPath.endsWith('Z')).toBe(true);
  });
});

describe('region queries', () => {
  const square = makeRegion([
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ]);

  it('finds the vertical range of centres for a disc', () => {
    expect(verticalInterval(square, 50, 10)).toEqual({ lo: 10, hi: 90 });
  });

  it('rejects positions too close to a side', () => {
    expect(verticalInterval(square, 5, 10)).toBeNull();
  });

  it('works for either winding', () => {
    const ccw = makeRegion([...square.points].reverse());
    expect(verticalInterval(ccw, 50, 10)).toEqual({ lo: 10, hi: 90 });
  });

  it('tests disc containment', () => {
    expect(regionContainsDisc(square, 50, 50, 10)).toBe(true);
    expect(regionContainsDisc(square, 95, 50, 10)).toBe(false);
  });

  it('knows the jar floor is near the bottom at the centre', () => {
    const iv = verticalInterval(JAR_SHAPE.body, JAR_CX, 5)!;
    expect(iv.hi).toBeCloseTo(JAR_SHAPE.innerBottom - 5, 6);
    expect(jarContainsDisc(JAR_CX, iv.hi, 5)).toBe(true);
    expect(jarContainsDisc(JAR_CX, JAR_H + 20, 5)).toBe(false);
  });

  it('lets overflow stack in the neck', () => {
    expect(jarContainsDisc(JAR_CX, JAR_SHAPE.neck.top + 20, 10)).toBe(true);
  });
});

describe('marbleRadius', () => {
  it('makes a full set of sizes cover the packing share of the area', () => {
    const n = 150;
    const r = marbleRadius(1 / n);
    expect(n * Math.PI * r * r).toBeCloseTo(PACKING * JAR_SHAPE.fillableArea, 3);
  });

  it('clamps tiny and huge sizes', () => {
    expect(marbleRadius(0)).toBe(MIN_RADIUS);
    expect(marbleRadius(Number.NaN)).toBe(MIN_RADIUS);
    expect(marbleRadius(5)).toBe(MAX_RADIUS);
  });

  it('accepts options', () => {
    expect(marbleRadius(0.01, { fillableArea: 10000, packing: 1, min: 0 })).toBeCloseTo(Math.sqrt(100 / Math.PI), 6);
  });
});

describe('fit and arch', () => {
  it('contain-fits and maps back', () => {
    const fit = fitContain(100, 200, 300, 300);
    expect(fit.scale).toBe(1.5);
    expect(fit.offsetX).toBe(75);
    expect(fit.offsetY).toBe(0);
    expect(unfit(fit, 75 + 15, 30)).toEqual({ x: 10, y: 20 });
  });

  it('draws a pointed arch whose arcs meet at the apex', () => {
    const d = archPath(0, 100, 100, 10, 200);
    expect(d).toContain('A');
    expect(d).toContain('50 10');
  });
});
