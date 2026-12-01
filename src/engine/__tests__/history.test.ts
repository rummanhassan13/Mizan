import { freezeUnits, buildJar } from '../jar';
import { habitOn, isActive, isScheduled, rulesOn, target } from '../schedule';
import { streakInfo } from '../streaks';
import { indexLogs } from '../days';
import type { ExcusedPeriod, Habit, HijriLookup, Log } from '../types';
import { december, doneEvery, fakeHijri, habit, log } from './helpers';

const today = '2026-12-31';
const jar = (habits: Habit[], logs: Log[], extra: { excused?: ExcusedPeriod[]; today?: string; frozen?: ReturnType<typeof freezeUnits> } = {}) =>
  buildJar({
    habits,
    logs,
    excused: extra.excused ?? [],
    period: december,
    today: extra.today ?? today,
    hijri: fakeHijri,
    frozenUnits: extra.frozen,
  });

describe('habit rule history', () => {
  it('reads the rules in force on each day', () => {
    const h = habit({
      id: 'q',
      targetCount: 3,
      pastRules: [
        { until: '2026-12-05', schedule: { type: 'daily' }, targetCount: 1 },
        { until: '2026-12-09', schedule: { type: 'weekdays', days: [1] }, targetCount: 2 },
      ],
    });
    expect(rulesOn(h, '2026-12-01').targetCount).toBe(1);
    expect(rulesOn(h, '2026-12-05').targetCount).toBe(1);
    expect(target(h, '2026-12-06')).toBe(2);
    expect(target(h, '2026-12-10')).toBe(3);
    expect(target(h)).toBe(3);
    expect(habitOn(h, '2026-12-20')).toBe(h);
    // 7 Dec is a Monday, 8 Dec a Tuesday.
    expect(isScheduled(h, '2026-12-07', fakeHijri)).toBe(true);
    expect(isScheduled(h, '2026-12-08', fakeHijri)).toBe(false);
  });

  it('raising the target keeps the days already met, their marbles and the streak', () => {
    const before = habit({ id: 'a', createdOn: '2026-12-01' });
    const logs = doneEvery('a', '2026-12-01', '2026-12-05');
    const old = jar([before], logs, { today: '2026-12-06' });
    expect(old.marbles.filter((m) => m.kind === 'good')).toHaveLength(5);

    const after: Habit = {
      ...before,
      targetCount: 3,
      pastRules: [{ until: '2026-12-05', schedule: { type: 'daily' }, targetCount: 1 }],
    };
    const now = jar([after], logs, { today: '2026-12-06' });
    expect(now.marbles.map((m) => m.id)).toEqual(old.marbles.map((m) => m.id));
    expect(now.marbles.map((m) => m.size)).toEqual(old.marbles.map((m) => m.size));
    expect(streakInfo(after, indexLogs(logs), [], '2026-12-06', fakeHijri).current).toBe(5);
  });

  it('turning marble-per-unit on keeps past marble ids', () => {
    const before = habit({ id: 's', createdOn: '2026-12-01', targetCount: 5 });
    const logs = doneEvery('s', '2026-12-01', '2026-12-03', 5);
    const old = jar([before], logs, { today: '2026-12-04' });
    const after: Habit = {
      ...before,
      marblePerUnit: true,
      pastRules: [{ until: '2026-12-03', schedule: { type: 'daily' }, targetCount: 5, marblePerUnit: false }],
    };
    const now = jar([after], logs, { today: '2026-12-04' });
    expect(now.marbles.map((m) => m.id)).toEqual(old.marbles.map((m) => m.id));
    expect(now.marbles.map((m) => m.id)).toContain('good:s:2026-12-01');
  });
});

describe('archived stretches', () => {
  const a = habit({ id: 'a', createdOn: '2026-12-01' });
  const b = habit({ id: 'b', createdOn: '2026-12-01', pauses: [{ from: '2026-12-03', to: '2026-12-20' }] });

  it("don't exist on paused days", () => {
    expect(isActive(b, '2026-12-02')).toBe(true);
    expect(isActive(b, '2026-12-03')).toBe(false);
    expect(isActive(b, '2026-12-19')).toBe(false);
    expect(isActive(b, '2026-12-20')).toBe(true);
  });

  it('restoring keeps the archived gap: past marbles keep their sizes and the streak holds', () => {
    const logs = [
      ...doneEvery('a', '2026-12-01', '2026-12-24'),
      ...doneEvery('b', '2026-12-01', '2026-12-02'),
      ...doneEvery('b', '2026-12-20', '2026-12-24'),
    ];
    // While archived (archivedOn 3 Dec), then after restore on 20 Dec with the gap kept.
    const archived = jar([a, { ...b, pauses: undefined, archivedOn: '2026-12-03' }], logs.filter((l) => l.habitId === 'a' || l.localDate < '2026-12-03'), { today: '2026-12-19' });
    const restored = jar([a, b], logs, { today: '2026-12-24' });
    for (const m of archived.marbles) {
      const same = restored.marbles.find((x) => x.id === m.id);
      expect(same?.size).toBeCloseTo(m.size, 12);
    }
    // The gap is not a run of missed days: 2 + 5 met days in a row.
    expect(streakInfo(b, indexLogs(logs), [], '2026-12-24', fakeHijri).current).toBe(7);
  });
});

describe('seasonal habits', () => {
  // Hijri month 9 from 10 to 19 December in this stand-in calendar.
  const hijri: HijriLookup = (d) => {
    const day = Number(d.slice(8, 10));
    return day >= 10 && day <= 19 ? { year: 1448, month: 9, day: day - 9 } : { year: 1448, month: day < 10 ? 8 : 10, day };
  };
  const fast = habit({ id: 'fast', createdOn: '2026-12-01', season: 'ramadan' });

  it('are due only in their season', () => {
    expect(isScheduled(fast, '2026-12-09', hijri)).toBe(false);
    expect(isScheduled(fast, '2026-12-10', hijri)).toBe(true);
    expect(isScheduled(fast, '2026-12-19', hijri)).toBe(true);
    expect(isScheduled(fast, '2026-12-20', hijri)).toBe(false);
  });

  it('take no jar capacity outside the season and fill it exactly inside', () => {
    const logs = doneEvery('fast', '2026-12-10', '2026-12-19');
    const { fill } = buildJar({ habits: [fast], logs, excused: [], period: december, today, hijri });
    expect(fill).toBeCloseTo(1, 10);
  });

  it("don't break a streak after the season ends", () => {
    const logs = doneEvery('fast', '2026-12-10', '2026-12-19');
    expect(streakInfo(fast, indexLogs(logs), [], '2026-12-25', hijri).current).toBe(10);
  });
});

describe('frozen capacity', () => {
  const salah = habit({ id: 'salah', createdOn: '2026-12-01', excuseGroup: 'salah_fasting' });
  const logs = doneEvery('salah', '2026-12-01', '2026-12-05').concat(doneEvery('salah', '2026-12-06', '2026-12-10'));
  const open: ExcusedPeriod[] = [{ id: 'e', start: '2026-12-06', end: null, scope: 'all' }];
  const ended: ExcusedPeriod[] = [{ id: 'e', start: '2026-12-06', end: '2026-12-10', scope: 'all' }];

  it('keeps marbles already in the jar the same size when an excused period is ended or deleted', () => {
    // Each day frozen as it was lived, with the period still open.
    let frozen = {};
    for (const d of december.days.slice(0, 10)) {
      frozen = freezeUnits({ habits: [salah], logs, excused: open, period: december, hijri: fakeHijri, frozenUnits: frozen }, d);
    }
    const before = jar([salah], logs, { excused: open, today: '2026-12-10', frozen });
    for (const excused of [ended, []]) {
      const after = jar([salah], logs, { excused, today: '2026-12-10', frozen });
      expect(after.marbles.map((m) => [m.id, m.size])).toEqual(before.marbles.map((m) => [m.id, m.size]));
    }
    // Without frozen days the sizes would move.
    const unfrozen = jar([salah], logs, { excused: ended, today: '2026-12-10' });
    expect(unfrozen.marbles.find((m) => m.date === '2026-12-06')!.size).not.toBeCloseTo(
      before.marbles.find((m) => m.date === '2026-12-06')!.size,
      6,
    );
  });

  it('freezing changes nothing by itself and the jar still fills exactly', () => {
    const all = doneEvery('salah', '2026-12-01', '2026-12-31');
    const frozen = freezeUnits({ habits: [salah], logs: all, excused: [], period: december, hijri: fakeHijri }, '2026-12-15');
    expect(Object.keys(frozen)).toHaveLength(15);
    const a = jar([salah], all);
    const b = jar([salah], all, { frozen });
    expect(b.marbles.map((m) => m.size)).toEqual(a.marbles.map((m) => m.size));
    expect(b.fill).toBeCloseTo(1, 10);
  });

  it('a habit added after the first marble of the day leaves that marble alone', () => {
    const a = habit({ id: 'a', createdOn: '2026-12-01' });
    const first = [log({ habitId: 'a', localDate: '2026-12-01' })];
    const frozen = freezeUnits({ habits: [a], logs: first, excused: [], period: december, hijri: fakeHijri }, '2026-12-01');
    const before = jar([a], first, { today: '2026-12-01', frozen });
    const after = jar([a, habit({ id: 'b', createdOn: '2026-12-01' })], first, { today: '2026-12-01', frozen });
    expect(after.marbles[0].size).toBe(before.marbles[0].size);
  });
});
