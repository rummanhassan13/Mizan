import { JAR_SHAPE, jarContainsDisc } from '../geometry';
import { packDiscs } from '../packing';
import { JarPhysics } from '../physics';
import { marbleRadius } from '../radius';

function dropAll(ids: string[], r: number, setup?: (p: JarPhysics) => void) {
  const p = new JarPhysics();
  setup?.(p);
  ids.forEach((id, i) => p.enqueue({ id, r, kind: i % 4 === 3 ? 'slipped' : 'good' }));
  const events = p.runUntilIdle();
  p.dispose();
  return events;
}

describe('JarPhysics', () => {
  it('drops marbles, lands them and freezes them inside the jar', () => {
    const ids = Array.from({ length: 12 }, (_, i) => `m${i}`);
    const r = marbleRadius(1 / 60);
    const { landed, frozen } = dropAll(ids, r);
    expect(new Set(landed.map((e) => e.id))).toEqual(new Set(ids));
    expect(frozen.map((e) => e.id).sort()).toEqual([...ids].sort());
    for (const f of frozen) {
      expect(f.escaped).toBe(false);
      expect(jarContainsDisc(f.x, f.y, r * 0.85)).toBe(true);
    }
  });

  it('lets marbles settle near the bottom of an empty jar', () => {
    const r = 12;
    const { frozen } = dropAll(['a'], r);
    expect(frozen[0].y).toBeGreaterThan(JAR_SHAPE.innerBottom - r - 4);
  });

  it('is deterministic for the same inputs', () => {
    const ids = Array.from({ length: 8 }, (_, i) => `d${i}`);
    const a = dropAll(ids, 9).frozen;
    const b = dropAll(ids, 9).frozen;
    expect(a).toEqual(b);
  });

  it('lands new marbles on frozen ones', () => {
    const r = 10;
    const existing = packDiscs([], Array.from({ length: 60 }, (_, i) => ({ id: `e${i}`, r })));
    const floor = Math.min(...existing.map((d) => d.y));
    const { frozen } = dropAll(['new'], r, (p) => existing.forEach((d) => p.addObstacle(d.id, d.x, d.y, d.r)));
    expect(frozen).toHaveLength(1);
    expect(frozen[0].y).toBeLessThan(floor + 1);
  });

  it('tracks activity and cancels', () => {
    const p = new JarPhysics();
    p.enqueue({ id: 'a', r: 8, kind: 'good' });
    p.enqueue({ id: 'a', r: 8, kind: 'good' });
    expect(p.activeCount).toBe(1);
    expect(p.isActive('a')).toBe(true);
    p.step();
    expect(p.activeBodies()).toHaveLength(1);
    p.cancel('a');
    expect(p.idle).toBe(true);
    p.dispose();
  });

  it('advances by wall-clock time in fixed steps', () => {
    const p = new JarPhysics();
    p.enqueue({ id: 'a', r: 8, kind: 'gold' });
    let landed = 0;
    for (let i = 0; i < 600 && !p.idle; i++) landed += p.advance(16.7).landed.length;
    expect(landed).toBe(1);
    expect(p.idle).toBe(true);
    p.dispose();
  });
});
