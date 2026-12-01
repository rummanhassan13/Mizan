import type { Marble } from '../../engine/types';
import { jarContainsDisc } from '../geometry';
import { placeMarbles } from '../placement';

const marble = (id: string, kind: Marble['kind'] = 'good', size = 1 / 60): Marble => ({
  id,
  kind,
  habitId: 'h',
  categoryKey: 'ilm',
  shade: 1,
  date: '2026-12-01',
  size,
  at: '2026-12-01T08:00:00Z',
});

describe('placeMarbles', () => {
  it('keeps saved positions', () => {
    const out = placeMarbles([marble('a')], { a: { x: 120, y: 300 } });
    expect(out[0]).toMatchObject({ x: 120, y: 300 });
  });

  it('packs marbles without positions inside the jar', () => {
    const marbles = Array.from({ length: 30 }, (_, i) => marble(`m${i}`));
    const out = placeMarbles(marbles, null);
    expect(out).toHaveLength(30);
    for (const p of out) expect(jarContainsDisc(p.x, p.y, p.r - 1e-6)).toBe(true);
  });

  it('places the moon last, on top', () => {
    const marbles = [marble('moon', 'moon', 2 / 60), ...Array.from({ length: 20 }, (_, i) => marble(`m${i}`))];
    const out = placeMarbles(marbles);
    const moon = out.find((p) => p.marble.id === 'moon')!;
    expect(out[out.length - 1].marble.id).toBe('moon');
    expect(moon.y).toBeLessThan(Math.max(...out.filter((p) => p !== moon).map((p) => p.y)));
  });

  it('is deterministic and ignores broken saved positions', () => {
    const marbles = Array.from({ length: 10 }, (_, i) => marble(`m${i}`));
    const a = placeMarbles(marbles, { m0: { x: Number.NaN, y: 1 } });
    const b = placeMarbles(marbles);
    expect(a).toEqual(b);
  });
});
