import { buildJar } from '../jar';
import { streakInfo } from '../streaks';
import { indexLogs } from '../days';
import type { ExcusedPeriod, Habit, Log, MarbleKind } from '../types';
import { december, doneEvery, fakeHijri, habit, january, log } from './helpers';

const jar = (
  habits: Habit[],
  logs: Log[],
  opts: { today?: string; excused?: ExcusedPeriod[]; period?: typeof december; moon?: boolean } = {},
) =>
  buildJar({
    habits,
    logs,
    excused: opts.excused ?? [],
    period: opts.period ?? december,
    today: opts.today ?? '2026-12-31',
    hijri: fakeHijri,
    moonMarbles: opts.moon,
  });

const kinds = (ms: { kind: MarbleKind }[]) => ms.map((m) => m.kind);

describe('logging good habits', () => {
  const quran = habit({ id: 'quran', createdOn: '2026-12-01' });

  it('one tap drops one marble', () => {
    const { marbles } = jar([quran], [log({ habitId: 'quran', localDate: '2026-12-01' })]);
    expect(kinds(marbles)).toEqual(['good']);
    expect(marbles[0]).toMatchObject({ habitId: 'quran', categoryKey: 'huquq_allah', date: '2026-12-01' });
  });

  it('undo removes the marble', () => {
    const l = log({ habitId: 'quran', localDate: '2026-12-01', undoneAt: '2026-12-01T09:00:00Z' });
    expect(jar([quran], [l]).marbles).toEqual([]);
  });

  it('a count habit drops one marble when the target is met, not one per tap', () => {
    const water = habit({ id: 'water', targetCount: 8, categoryKey: 'body', createdOn: '2026-12-01' });
    const taps = Array.from({ length: 7 }, () => log({ habitId: 'water', localDate: '2026-12-02' }));
    expect(jar([water], taps).marbles).toHaveLength(0);
    const more = [...taps, log({ habitId: 'water', localDate: '2026-12-02' }), log({ habitId: 'water', localDate: '2026-12-02' })];
    expect(kinds(jar([water], more).marbles)).toEqual(['good']);
  });

  it('salah drops one marble per prayer, capped at five', () => {
    const salah = habit({ id: 'salah', targetCount: 5, marblePerUnit: true, createdOn: '2026-12-01' });
    const prayers = Array.from({ length: 6 }, () => log({ habitId: 'salah', localDate: '2026-12-03' }));
    const { marbles } = jar([salah], prayers.slice(0, 3));
    expect(marbles).toHaveLength(3);
    expect(jar([salah], prayers).marbles).toHaveLength(5);
  });

  it('salah logs tagged with a prayer keep the per-unit ids, whatever prayer each was for', () => {
    const salah = habit({ id: 'salah', targetCount: 5, marblePerUnit: true, createdOn: '2026-12-01' });
    const d = '2026-12-03';
    const tagged = [
      log({ habitId: 'salah', localDate: d, prayer: 'asr', createdAt: '2026-12-03T15:00:00Z' }),
      log({ habitId: 'salah', localDate: d, prayer: 'fajr', createdAt: '2026-12-03T16:00:00Z' }),
    ];
    const untagged = tagged.map(({ prayer: _prayer, ...l }) => l);
    const ids = jar([salah], tagged).marbles.map((m) => m.id);
    expect(ids).toEqual([`good:salah:${d}:1`, `good:salah:${d}:2`]);
    expect(jar([salah], untagged).marbles.map((m) => m.id)).toEqual(ids);
    // Undoing one prayer: the remaining unit keeps id :1, :2 goes.
    const undone = [{ ...tagged[0], undoneAt: '2026-12-03T17:00:00Z' }, tagged[1]];
    expect(jar([salah], undone).marbles.map((m) => [m.id, m.logId])).toEqual([[`good:salah:${d}:1`, tagged[1].id]]);
  });

  it('uses a log index passed in instead of re-indexing, with the same result', () => {
    const logs = doneEvery('quran', '2026-12-01', '2026-12-05');
    const fresh = jar([quran], logs);
    const withIndex = buildJar({
      habits: [quran],
      logs,
      index: indexLogs(logs),
      excused: [],
      period: december,
      today: '2026-12-31',
      hijri: fakeHijri,
    });
    expect(withIndex).toEqual(fresh);
  });

  it('marble ids are stable across rebuilds', () => {
    const logs = doneEvery('quran', '2026-12-01', '2026-12-05');
    const a = jar([quran], logs).marbles.map((m) => m.id);
    const b = jar([quran], [...logs].reverse()).marbles.map((m) => m.id);
    expect(b).toEqual(a);
  });

  it('ignores days after today', () => {
    const logs = doneEvery('quran', '2026-12-01', '2026-12-10');
    expect(jar([quran], logs, { today: '2026-12-05' }).marbles).toHaveLength(5);
  });
});

describe('intended marbles', () => {
  const h = habit({ id: 'tahajjud', createdOn: '2026-12-01' });

  it('drop a small marble when the user intended but missed', () => {
    const { marbles } = jar([h], [log({ habitId: 'tahajjud', localDate: '2026-12-02', type: 'intended' })]);
    expect(kinds(marbles)).toEqual(['intended']);
    const full = jar([h], [log({ habitId: 'tahajjud', localDate: '2026-12-03' })]).marbles[0];
    expect(marbles[0].size).toBeCloseTo(full.size / 2, 12);
  });

  it('are replaced by a good marble if the deed gets done that day', () => {
    const logs = [
      log({ habitId: 'tahajjud', localDate: '2026-12-02', type: 'intended' }),
      log({ habitId: 'tahajjud', localDate: '2026-12-02' }),
    ];
    expect(kinds(jar([h], logs).marbles)).toEqual(['good']);
  });
});

describe('bad habits, slips and tawbah', () => {
  const smoke = habit({ id: 'smoke', kind: 'bad', categoryKey: 'body', createdOn: '2026-12-01' });

  it('resisted and slipped can each be logged several times a day', () => {
    const logs = [
      log({ habitId: 'smoke', localDate: '2026-12-02', type: 'resisted' }),
      log({ habitId: 'smoke', localDate: '2026-12-02', type: 'resisted' }),
      log({ habitId: 'smoke', localDate: '2026-12-02', type: 'slipped' }),
    ];
    expect(kinds(jar([smoke], logs).marbles)).toEqual(['resisted', 'resisted', 'slipped']);
  });

  it('tawbah turns a slipped marble into a pearl, keeping its id', () => {
    const slip = log({ habitId: 'smoke', localDate: '2026-12-02', type: 'slipped' });
    const before = jar([smoke], [slip]).marbles[0];
    const after = jar([smoke], [{ ...slip, repentedAt: '2026-12-02T21:00:00Z' }]).marbles[0];
    expect(before.kind).toBe('slipped');
    expect(after.kind).toBe('tawbah');
    expect(after.id).toBe(before.id);
  });
});

describe('streaks and gold marbles', () => {
  const adhkar = habit({ id: 'adhkar', createdOn: '2026-12-01' });

  it('earns gold on the 7th and 14th day in a row', () => {
    const { marbles } = jar([adhkar], doneEvery('adhkar', '2026-12-01', '2026-12-14'));
    const gold = marbles.filter((m) => m.kind === 'gold');
    expect(gold.map((m) => m.date)).toEqual(['2026-12-07', '2026-12-14']);
  });

  it('places gold right after the marble that earned it', () => {
    const { marbles } = jar([adhkar], doneEvery('adhkar', '2026-12-01', '2026-12-07'));
    expect(kinds(marbles).slice(-2)).toEqual(['good', 'gold']);
  });

  it('a missed day resets the streak', () => {
    const logs = [
      ...doneEvery('adhkar', '2026-12-01', '2026-12-05'),
      ...doneEvery('adhkar', '2026-12-07', '2026-12-12'),
    ];
    expect(jar([adhkar], logs).marbles.filter((m) => m.kind === 'gold')).toHaveLength(0);
    const info = streakInfo(adhkar, indexLogs(logs), [], '2026-12-12', fakeHijri);
    expect(info.current).toBe(6);
  });

  it("today not being done yet doesn't break the streak", () => {
    const logs = doneEvery('adhkar', '2026-12-01', '2026-12-05');
    expect(streakInfo(adhkar, indexLogs(logs), [], '2026-12-06', fakeHijri).current).toBe(5);
  });

  it('an excused day neither breaks nor counts', () => {
    const salah = habit({ id: 'salah', createdOn: '2026-12-01', excuseGroup: 'salah_fasting' });
    const excused: ExcusedPeriod[] = [{ id: 'e', start: '2026-12-04', end: '2026-12-08', scope: 'salah_fasting' }];
    const logs = [
      ...doneEvery('salah', '2026-12-01', '2026-12-03'),
      ...doneEvery('salah', '2026-12-09', '2026-12-12'),
    ];
    const gold = jar([salah], logs, { excused }).marbles.filter((m) => m.kind === 'gold');
    expect(gold.map((m) => m.date)).toEqual(['2026-12-12']);
  });

  it('Mon/Thu habits streak across the days in between', () => {
    const fast = habit({ id: 'fast', createdOn: '2026-12-01', schedule: { type: 'sunnah', rule: 'mon_thu' } });
    // Mondays and Thursdays from 3 Dec to 21 Dec: 3, 7, 10, 14, 17, 21, 24
    const days = ['2026-12-03', '2026-12-07', '2026-12-10', '2026-12-14', '2026-12-17', '2026-12-21', '2026-12-24'];
    const logs = days.map((d) => log({ habitId: 'fast', localDate: d }));
    const gold = jar([fast], logs).marbles.filter((m) => m.kind === 'gold');
    expect(gold.map((m) => m.date)).toEqual(['2026-12-24']);
  });

  it('streaks carry across month boundaries into the next jar', () => {
    const logs = doneEvery('adhkar', '2026-12-28', '2027-01-03');
    const h = habit({ id: 'adhkar', createdOn: '2026-12-28' });
    expect(jar([h], logs).marbles.filter((m) => m.kind === 'gold')).toHaveLength(0);
    const jan = jar([h], logs, { period: january, today: '2027-01-03' });
    expect(jan.marbles.filter((m) => m.kind === 'gold').map((m) => m.date)).toEqual(['2027-01-03']);
  });

  it('a bad habit day counts when resisted with no slip', () => {
    const smoke = habit({ id: 'smoke', kind: 'bad', createdOn: '2026-12-01' });
    const logs = Array.from({ length: 7 }, (_, i) =>
      log({ habitId: 'smoke', localDate: `2026-12-0${i + 1}`, type: 'resisted' }),
    );
    expect(jar([smoke], logs).marbles.filter((m) => m.kind === 'gold')).toHaveLength(1);
    const withSlip = [...logs, log({ habitId: 'smoke', localDate: '2026-12-04', type: 'slipped' })];
    expect(jar([smoke], withSlip).marbles.filter((m) => m.kind === 'gold')).toHaveLength(0);
  });
});

describe('moon marbles', () => {
  const h = habit({ id: 'quran', createdOn: '2026-11-01' });

  it('drop when every scheduled day of the month is met', () => {
    const { marbles } = jar([h], doneEvery('quran', '2026-12-01', '2026-12-31'), { moon: true });
    const moon = marbles.filter((m) => m.kind === 'moon');
    expect(moon).toHaveLength(1);
    expect(moon[0].date).toBe('2026-12-31');
    expect(marbles[marbles.length - 1].kind).toBe('moon');
  });

  it("don't drop before the month's last scheduled day or after a missed day", () => {
    const logs = doneEvery('quran', '2026-12-01', '2026-12-31');
    expect(jar([h], logs, { moon: true, today: '2026-12-30' }).marbles.some((m) => m.kind === 'moon')).toBe(false);
    const missing = logs.filter((l) => l.localDate !== '2026-12-15');
    expect(jar([h], missing, { moon: true }).marbles.some((m) => m.kind === 'moon')).toBe(false);
  });

  it('are off unless enabled (v1.1)', () => {
    expect(jar([h], doneEvery('quran', '2026-12-01', '2026-12-31')).marbles.some((m) => m.kind === 'moon')).toBe(false);
  });
});
