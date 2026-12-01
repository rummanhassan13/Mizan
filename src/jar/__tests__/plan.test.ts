import type { Marble, MarbleKind } from '../../engine/types';
import { CALM_STEPS, MAX_BODY_STEPS } from '../constants';
import {
  nextTransforming,
  arrivalOrder,
  hitTest,
  marbleContentKey,
  planArrivals,
  reconcile,
  roundPositions,
  sanitizePositions,
  shouldFreeze,
} from '../plan';

const marble = (id: string, kind: MarbleKind = 'good'): Marble => ({
  id,
  kind,
  habitId: 'h',
  categoryKey: 'huquq_allah',
  shade: 0,
  date: '2026-12-01',
  size: 0.01,
  at: '2026-12-01T08:00:00Z',
});

describe('reconcile', () => {
  it('treats everything without a position as fresh on first mount', () => {
    const r = reconcile(new Map(), [marble('a'), marble('b')], () => false);
    expect(r.fresh.map((m) => m.id)).toEqual(['a', 'b']);
    expect(r.known).toEqual([]);
    expect(r.repented).toEqual([]);
  });

  it('keeps placed marbles and finds removals', () => {
    const prev = new Map<string, MarbleKind>([
      ['a', 'good'],
      ['gone', 'good'],
    ]);
    const r = reconcile(prev, [marble('a'), marble('c')], (id) => id === 'a');
    expect(r.known.map((m) => m.id)).toEqual(['a']);
    expect(r.fresh.map((m) => m.id)).toEqual(['c']);
    expect(r.removed).toEqual(['gone']);
  });

  it('detects slipped turning to tawbah', () => {
    const prev = new Map<string, MarbleKind>([['s', 'slipped']]);
    const r = reconcile(prev, [marble('s', 'tawbah')], () => true);
    expect(r.repented).toEqual(['s']);
  });

  it('does not animate tawbah marbles seen for the first time', () => {
    const r = reconcile(new Map(), [marble('s', 'tawbah')], () => true);
    expect(r.repented).toEqual([]);
  });
});

describe('arrivals', () => {
  it('puts moon marbles last', () => {
    expect(arrivalOrder([marble('m', 'moon'), marble('a'), marble('b')]).map((m) => m.id)).toEqual(['a', 'b', 'm']);
  });

  it('drops everything within the budget', () => {
    const p = planArrivals([marble('a'), marble('b')], { reducedMotion: false });
    expect(p.drop.map((m) => m.id)).toEqual(['a', 'b']);
    expect(p.pack).toEqual([]);
  });

  it('packs everything in reduced motion', () => {
    const p = planArrivals([marble('a')], { reducedMotion: true });
    expect(p.pack).toHaveLength(1);
    expect(p.drop).toHaveLength(0);
  });

  it('packs overflow and still drops the newest few', () => {
    const fresh = Array.from({ length: 100 }, (_, i) => marble(`m${i}`));
    const p = planArrivals(fresh, { reducedMotion: false, maxActive: 40, dropTail: 3 });
    expect(p.pack).toHaveLength(97);
    expect(p.drop.map((m) => m.id)).toEqual(['m97', 'm98', 'm99']);
  });

  it('counts bodies already in flight against the budget', () => {
    const fresh = Array.from({ length: 5 }, (_, i) => marble(`m${i}`));
    const p = planArrivals(fresh, { reducedMotion: false, maxActive: 40, activeNow: 38, dropTail: 3 });
    expect(p.drop).toHaveLength(2);
    expect(p.pack).toHaveLength(3);
  });
});

describe('shouldFreeze', () => {
  const base = { sleeping: false, speed: 1, calmSteps: 0, ageSteps: 10 };
  it('freezes sleeping bodies', () => expect(shouldFreeze({ ...base, sleeping: true })).toBe(true));
  it('freezes bodies that stayed calm', () =>
    expect(shouldFreeze({ ...base, speed: 0.01, calmSteps: CALM_STEPS })).toBe(true));
  it('keeps moving bodies', () => expect(shouldFreeze(base)).toBe(false));
  it('freezes after the age limit', () => expect(shouldFreeze({ ...base, ageSteps: MAX_BODY_STEPS })).toBe(true));
});

describe('positions', () => {
  it('drops broken saved positions', () => {
    expect(
      sanitizePositions({ a: { x: 10, y: 20 }, b: { x: Number.NaN, y: 1 }, c: { x: 5000, y: 1 } }),
    ).toEqual({ a: { x: 10, y: 20 } });
    expect(sanitizePositions(undefined)).toEqual({});
  });

  it('rounds for storage', () => {
    expect(roundPositions({ a: { x: 1.23456, y: 2.98765 } })).toEqual({ a: { x: 1.23, y: 2.99 } });
  });
});

describe('hitTest', () => {
  const discs = [
    { id: 'a', x: 10, y: 10, r: 5 },
    { id: 'b', x: 18, y: 10, r: 5 },
  ];
  it('finds the marble under a tap', () => expect(hitTest(discs, 10, 11)).toBe('a'));
  it('prefers the closest centre where marbles overlap', () => expect(hitTest(discs, 16, 10)).toBe('b'));
  it('returns null on empty glass', () => expect(hitTest(discs, 100, 100)).toBeNull());
  it('allows a little slop for small marbles', () => expect(hitTest(discs, 10, 17, 3)).toBe('a'));
});

describe('marbleContentKey', () => {
  it('ignores array identity but sees drawn changes', () => {
    const a = [marble('a'), marble('b')];
    expect(marbleContentKey(a)).toBe(marbleContentKey([...a]));
    expect(marbleContentKey(a)).not.toBe(marbleContentKey([marble('a'), marble('b', 'slipped')]));
    expect(marbleContentKey(a)).not.toBe(marbleContentKey([marble('a')]));
  });
});

describe('nextTransforming', () => {
  const tawbah = new Set(['a', 'b']);
  const isTawbah = (id: string) => tawbah.has(id);
  const from = (id: string) => (id === 'missing' ? undefined : `slipped-${id}`);

  it('returns the same object when nothing changes', () => {
    const prev = { a: 'slipped-a' };
    expect(nextTransforming(prev, isTawbah, [], from)).toBe(prev);
  });

  it('adds newly repented marbles with their slipped look', () => {
    expect(nextTransforming({}, isTawbah, ['b'], from)).toEqual({ b: 'slipped-b' });
  });

  it('drops marbles that are no longer tawbah (undone or removed)', () => {
    const prev = { a: 'slipped-a', c: 'slipped-c' };
    const next = nextTransforming(prev, isTawbah, [], from);
    expect(next).toEqual({ a: 'slipped-a' });
    expect(prev).toEqual({ a: 'slipped-a', c: 'slipped-c' });
  });

  it('skips repented ids it cannot draw', () => {
    const prev = {};
    expect(nextTransforming(prev, isTawbah, ['missing'], from)).toBe(prev);
  });
});
