import { JAR_SHAPE, jarContainsDisc } from '../geometry';
import { type Disc, packDiscs } from '../packing';
import { marbleRadius } from '../radius';

function overlaps(discs: Disc[], tolerance = 1e-6): [string, string] | null {
  for (let i = 0; i < discs.length; i++) {
    for (let j = i + 1; j < discs.length; j++) {
      const a = discs[i];
      const b = discs[j];
      if (Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r - tolerance) return [a.id, b.id];
    }
  }
  return null;
}

const items = (n: number, size = 1 / 150) =>
  Array.from({ length: n }, (_, i) => ({ id: `m${i}`, r: marbleRadius(size * (i % 5 === 0 ? 0.5 : 1)) }));

describe('packDiscs', () => {
  it('rests the first marble on the floor', () => {
    const [d] = packDiscs([], [{ id: 'a', r: 10 }]);
    expect(d.y).toBeGreaterThan(JAR_SHAPE.innerBottom - 10 - 0.51);
    expect(d.y).toBeLessThanOrEqual(JAR_SHAPE.innerBottom - 10 + 1e-6);
    expect(jarContainsDisc(d.x, d.y, d.r)).toBe(true);
  });

  it('places a month of marbles without overlap, inside the jar', () => {
    const out = packDiscs([], items(150));
    expect(out).toHaveLength(150);
    expect(overlaps(out)).toBeNull();
    for (const d of out) expect(jarContainsDisc(d.x, d.y, d.r - 1e-6)).toBe(true);
  });

  it('fills from the bottom up', () => {
    const out = packDiscs([], items(60));
    const firstTen = out.slice(0, 10).reduce((s, d) => s + d.y, 0) / 10;
    const lastTen = out.slice(-10).reduce((s, d) => s + d.y, 0) / 10;
    expect(lastTen).toBeLessThan(firstTen);
  });

  it('is deterministic', () => {
    expect(packDiscs([], items(80))).toEqual(packDiscs([], items(80)));
  });

  it('respects existing marbles', () => {
    const existing = packDiscs([], items(40));
    const more = packDiscs(existing, items(40).map((it) => ({ ...it, id: `n${it.id}` })));
    expect(overlaps([...existing, ...more])).toBeNull();
  });

  it('a full month reaches roughly the shoulder', () => {
    const n = 150;
    const out = packDiscs([], Array.from({ length: n }, (_, i) => ({ id: `f${i}`, r: marbleRadius(1 / n) })));
    const top = Math.min(...out.map((d) => d.y - d.r));
    const height = JAR_SHAPE.innerBottom - JAR_SHAPE.fillLineY;
    expect(top).toBeLessThan(JAR_SHAPE.fillLineY + height * 0.25);
  });

  it('handles 450 marbles quickly', () => {
    const t0 = Date.now();
    const out = packDiscs([], items(450, 1 / 450));
    expect(out).toHaveLength(450);
    expect(overlaps(out)).toBeNull();
    expect(Date.now() - t0).toBeLessThan(3000);
  });

  it('heaps overflow without crashing', () => {
    const out = packDiscs([], Array.from({ length: 80 }, (_, i) => ({ id: `o${i}`, r: 30 })));
    expect(out).toHaveLength(80);
    for (const d of out) expect(Number.isFinite(d.y)).toBe(true);
  });
});
