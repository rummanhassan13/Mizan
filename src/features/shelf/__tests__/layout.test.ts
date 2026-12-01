import type { JarRecord } from '../../../db/types';
import {
  archPath,
  boardGeometry,
  buildShelfSections,
  grainPaths,
  mirrorX,
  nicheBox,
  parsePeriodKey,
  plankTop,
  shelfIsEmpty,
  woodTones,
  type ShelfYearInput,
} from '../layout';

const jar = (periodKey: string, periodType: 'gregorian' | 'hijri' = 'gregorian', sealed = true): JarRecord => ({
  periodKey,
  periodType,
  label: periodKey,
  openedAt: `${periodKey}-01T00:00:00.000Z`,
  sealedAt: sealed ? `${periodKey}-28T00:00:00.000Z` : null,
  summary: null,
});

describe('parsePeriodKey', () => {
  test('reads year and month', () => {
    expect(parsePeriodKey('2026-12')).toEqual({ year: 2026, month: 12 });
    expect(parsePeriodKey('1448-07')).toEqual({ year: 1448, month: 7 });
  });
  test('rejects anything else', () => {
    for (const k of ['2026-13', '2026-00', '2026-1', 'abc', '2026-12-01', '']) expect(parsePeriodKey(k)).toBeNull();
  });
});

describe('buildShelfSections', () => {
  test('a new user sees only this year with the open jar in its month', () => {
    const s = buildShelfSections([], { periodKey: '2026-12', mode: 'gregorian' });
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ mode: 'gregorian', year: 2026, isCurrentYear: true, sealedCount: 0 });
    expect(s[0].niches).toHaveLength(12);
    expect(s[0].niches[11]).toMatchObject({ month: 12, periodKey: '2026-12', kind: 'current', jar: null });
    expect(s[0].niches.slice(0, 11).every((n) => n.kind === 'empty')).toBe(true);
  });

  test('sealed jars sit in their month niche; current year first; other years follow', () => {
    const shelf: ShelfYearInput[] = [
      { mode: 'gregorian', year: 2026, jars: [jar('2026-10'), jar('2026-11')] },
      { mode: 'gregorian', year: 2025, jars: [jar('2025-12')] },
    ];
    const s = buildShelfSections(shelf, { periodKey: '2027-01', mode: 'gregorian' });
    expect(s.map((x) => x.year)).toEqual([2027, 2026, 2025]);
    expect(s[0].niches[0].kind).toBe('current');
    expect(s[1].isCurrentYear).toBe(false);
    expect(s[1].niches[9]).toMatchObject({ kind: 'sealed', periodKey: '2026-10' });
    expect(s[1].niches[10].jar?.periodKey).toBe('2026-11');
    expect(s[1].niches[11].kind).toBe('empty');
    expect(s[1].sealedCount).toBe(2);
    expect(s[2].niches[11].kind).toBe('sealed');
  });

  test('the current year group is moved first and keeps its sealed jars', () => {
    const shelf: ShelfYearInput[] = [
      { mode: 'hijri', year: 1447, jars: [jar('1447-12', 'hijri')] },
      { mode: 'hijri', year: 1448, jars: [jar('1448-05', 'hijri')] },
    ];
    const s = buildShelfSections(shelf, { periodKey: '1448-06', mode: 'hijri' });
    expect(s.map((x) => x.year)).toEqual([1448, 1447]);
    expect(s[0].niches[4].kind).toBe('sealed');
    expect(s[0].niches[5].kind).toBe('current');
  });

  test('calendars are kept apart: a Gregorian year is not the current Hijri year', () => {
    const shelf: ShelfYearInput[] = [{ mode: 'gregorian', year: 2026, jars: [jar('2026-11')] }];
    const s = buildShelfSections(shelf, { periodKey: '1448-06', mode: 'hijri' });
    expect(s.map((x) => `${x.mode}-${x.year}`)).toEqual(['hijri-1448', 'gregorian-2026']);
    expect(s[1].niches.some((n) => n.kind === 'current')).toBe(false);
  });

  test('unsealed jars are never placed, and groups with only unsealed jars drop out', () => {
    const shelf: ShelfYearInput[] = [{ mode: 'gregorian', year: 2025, jars: [jar('2025-05', 'gregorian', false)] }];
    expect(buildShelfSections(shelf, null)).toEqual([]);
    expect(shelfIsEmpty(shelf)).toBe(true);
    expect(shelfIsEmpty([{ mode: 'gregorian', year: 2025, jars: [jar('2025-05')] }])).toBe(false);
  });

  test('without an open jar (before onboarding) nothing is invented', () => {
    expect(buildShelfSections([], null)).toEqual([]);
  });
});

describe('board geometry', () => {
  test('four niches a row on a phone, three on a narrow screen', () => {
    expect(boardGeometry(358).columns).toBe(4);
    expect(boardGeometry(260).columns).toBe(3);
    expect(boardGeometry(358).rows).toBe(3);
    expect(boardGeometry(260).rows).toBe(4);
  });

  test('niches fit inside the board and do not overlap', () => {
    for (const w of [240, 300, 358, 600]) {
      const g = boardGeometry(w);
      const boxes = Array.from({ length: 12 }, (_, i) => nicheBox(g, i));
      for (const b of boxes) {
        expect(b.x).toBeGreaterThanOrEqual(g.frame);
        expect(b.x + b.width).toBeLessThanOrEqual(g.width - g.frame + 0.5);
        expect(b.y + b.height).toBeLessThanOrEqual(g.height);
        expect(plankTop(g, b.row)).toBe(b.y + b.height);
      }
      expect(boxes[1].x).toBeGreaterThan(boxes[0].x + boxes[0].width);
      expect(boxes[g.columns].y).toBeGreaterThan(boxes[0].y + boxes[0].height);
      expect(plankTop(g, g.rows - 1) + g.plank + g.frame).toBeLessThanOrEqual(g.height + 0.5);
    }
  });

  test('a zero width gives an empty board, not NaN', () => {
    const g = boardGeometry(0);
    expect(g.nicheWidth).toBe(0);
    expect(Number.isFinite(g.height)).toBe(true);
  });

  test('mirrorX puts January at the right edge in RTL', () => {
    const g = boardGeometry(358);
    const jan = nicheBox(g, 0);
    const m = mirrorX(g, jan, true);
    expect(m.x + m.width).toBeCloseTo(g.width - jan.x);
    expect(mirrorX(g, jan, false)).toBe(jan);
  });
});

describe('artwork geometry', () => {
  test('archPath is a closed pointed arch inside its box', () => {
    const d = archPath(10, 20, 80, 120);
    expect(d.startsWith('M10 140')).toBe(true);
    expect(d).toContain('A');
    expect(d.endsWith('Z')).toBe(true);
    expect(d).not.toMatch(/-\d/); // nothing drawn outside the box's top-left
    expect(d).toContain('50 20'); // the apex at the top centre
  });

  test('grain is deterministic for a seed and stays within the board width', () => {
    const a = grainPaths(300, 400, 7);
    expect(a).toEqual(grainPaths(300, 400, 7));
    expect(a).not.toEqual(grainPaths(300, 400, 8));
    expect(a).toHaveLength(9);
    for (const d of a) expect(d).toMatch(/^M0 [\d.]+( Q[\d. -]+)+$/);
  });

  test('wood tones differ by scheme and are hex colours', () => {
    const light = woodTones('light');
    const dark = woodTones('dark');
    expect(light.panel).not.toBe(dark.panel);
    for (const v of [...Object.values(light), ...Object.values(dark)]) expect(v).toMatch(/^#[0-9A-F]{6}$/i);
  });
});
