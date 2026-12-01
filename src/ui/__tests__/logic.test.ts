import {
  chipVariant,
  clamp,
  formatClock,
  parseClock,
  pips,
  ringDash,
  setClockPart,
  shiftClock,
  snapClock,
  stepValue,
  textAlignFor,
} from '../logic/controls';
import { crescentPath, eightPointStarPath, girihTilePath, patternPath, seededRandom, starField } from '../logic/geometry';

describe('controls', () => {
  test('ringDash', () => {
    const r = 10;
    const full = 2 * Math.PI * r;
    expect(ringDash(0, r)).toEqual({ circumference: full, offset: full });
    expect(ringDash(1, r).offset).toBe(0);
    expect(ringDash(0.5, r).offset).toBeCloseTo(full / 2);
    expect(ringDash(3, r).offset).toBe(0);
    expect(ringDash(Number.NaN, r).offset).toBe(full);
  });

  test('clamp and stepValue', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(stepValue(0, 1, -2, 2)).toBe(1);
    expect(stepValue(2, 1, -2, 2)).toBe(2);
    expect(stepValue(-2, -1, -2, 2)).toBe(-2);
    expect(stepValue(0.1, 1, 0, 10, 0.1)).toBeCloseTo(0.2);
    expect(stepValue(7, 1, 0, 60, 5)).toBe(10);
    expect(stepValue(3, 1, Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY)).toBe(4);
  });

  test('clock parsing and formatting', () => {
    expect(parseClock('06:05')).toEqual({ hours: 6, minutes: 5 });
    expect(parseClock('6:05')).toEqual({ hours: 6, minutes: 5 });
    expect(parseClock('24:00')).toBeNull();
    expect(parseClock('12:60')).toBeNull();
    expect(parseClock(undefined)).toBeNull();
    expect(formatClock({ hours: 7, minutes: 3 })).toBe('07:03');
  });

  test('clock arithmetic wraps around midnight', () => {
    expect(shiftClock('23:30', 60)).toBe('00:30');
    expect(shiftClock('00:00', -5)).toBe('23:55');
    expect(shiftClock('bad', 15)).toBe('00:15');
    expect(snapClock('10:58', 5)).toBe('10:55');
    expect(setClockPart('23:10', 'hours', 24)).toBe('00:10');
    expect(setClockPart('00:10', 'hours', -1)).toBe('23:10');
    expect(setClockPart('10:55', 'minutes', 60)).toBe('10:00');
    expect(setClockPart('10:00', 'minutes', -5)).toBe('10:55');
  });

  test('textAlignFor follows reading direction', () => {
    expect(textAlignFor(undefined, false, false)).toBeUndefined();
    expect(textAlignFor('center', true, false)).toBe('center');
    // Matching directions: RN swaps by itself.
    expect(textAlignFor('start', false, false)).toBe('left');
    expect(textAlignFor('start', true, true)).toBe('left');
    // Urdu chosen, layout not yet RTL: flip manually.
    expect(textAlignFor('start', true, false)).toBe('right');
    expect(textAlignFor('end', true, false)).toBe('left');
  });

  test('pips and chip variants', () => {
    expect(pips(2)).toEqual([true, true, false, false, false]);
    expect(pips(9)).toEqual([true, true, true, true, true]);
    expect(chipVariant({ kind: 'bad', target: 1 })).toBe('bad');
    expect(chipVariant({ kind: 'good', target: 5, marblePerUnit: true })).toBe('salah');
    expect(chipVariant({ kind: 'good', target: 8 })).toBe('count');
    expect(chipVariant({ kind: 'good', target: 1 })).toBe('single');
  });
});

describe('geometry', () => {
  test('eight-point star has 16 vertices on two radii', () => {
    const d = eightPointStarPath(0, 0, 10);
    const pts = [...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    expect(pts).toHaveLength(16);
    expect(d.endsWith('Z')).toBe(true);
    const radii = pts.map(([x, y]) => Math.hypot(x, y));
    expect(radii.filter((r) => Math.abs(r - 10) < 0.02)).toHaveLength(8);
    expect(pts[0]).toEqual([0, -10]);
  });

  test('pattern covers the area with whole tiles', () => {
    expect(patternPath(0, 100)).toBe('');
    const tile = girihTilePath(0, 0, 72);
    expect(tile.match(/Z/g)).toHaveLength(2);
    const full = patternPath(144, 72, 72);
    // (144/72 + 2) columns × (72/72 + 2) rows
    expect(full.match(/Z/g)).toHaveLength(4 * 3 * 2);
  });

  test('crescent path is a closed two-arc shape', () => {
    const d = crescentPath(50, 50, 16, 0.3);
    expect(d.match(/A/g)).toHaveLength(2);
    expect(d.startsWith('M')).toBe(true);
    expect(d.endsWith('Z')).toBe(true);
  });

  test('star field is deterministic and inside the sky band', () => {
    const a = starField(400, 800, 20, 7);
    expect(a).toEqual(starField(400, 800, 20, 7));
    expect(a).not.toEqual(starField(400, 800, 20, 8));
    for (const s of a) {
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.x).toBeLessThanOrEqual(400);
      expect(s.y).toBeLessThanOrEqual(800 * 0.55);
      expect(s.opacity).toBeLessThan(0.6);
    }
    const r = seededRandom(1);
    const v = r();
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThan(1);
  });
});
