import { hazeLevel } from '../haze';
import { buildJar } from '../jar';
import { jarsToSeal, summarise } from '../summary';
import { december, doneEvery, fakeHijri, habit, log } from './helpers';

describe('haze', () => {
  const slip = (date: string, over = {}) =>
    log({ habitId: 'smoke', localDate: date, type: 'slipped', ...over });

  it('adds one step per unrepented slip in the last 7 days', () => {
    expect(hazeLevel([], '2026-12-10')).toBe(0);
    expect(hazeLevel([slip('2026-12-10'), slip('2026-12-04')], '2026-12-10')).toBe(2);
  });

  it('drops slips older than a week', () => {
    expect(hazeLevel([slip('2026-12-03')], '2026-12-10')).toBe(0);
  });

  it('clears a step for each tawbah and ignores undone slips', () => {
    const logs = [
      slip('2026-12-09', { repentedAt: '2026-12-09T22:00:00Z' }),
      slip('2026-12-09', { undoneAt: '2026-12-09T22:00:00Z' }),
      slip('2026-12-10'),
    ];
    expect(hazeLevel(logs, '2026-12-10')).toBe(1);
  });

  it('caps at five steps', () => {
    const logs = Array.from({ length: 9 }, () => slip('2026-12-10'));
    expect(hazeLevel(logs, '2026-12-10')).toBe(5);
  });
});

describe('month summary', () => {
  const quran = habit({ id: 'quran' });
  const water = habit({ id: 'water', categoryKey: 'body' });
  const smoke = habit({ id: 'smoke', kind: 'bad', categoryKey: 'body' });
  const habits = [quran, water, smoke];
  const logs = [
    ...doneEvery('quran', '2026-12-01', '2026-12-31'),
    ...doneEvery('water', '2026-12-01', '2026-12-10'),
    log({ habitId: 'smoke', localDate: '2026-12-02', type: 'resisted' }),
    log({ habitId: 'smoke', localDate: '2026-12-03', type: 'slipped', repentedAt: '2026-12-03T20:00:00Z' }),
    log({ habitId: 'smoke', localDate: '2026-12-04', type: 'slipped' }),
  ];
  const base = { habits, logs, excused: [], period: december, today: '2026-12-31', hijri: fakeHijri };
  const { marbles, fill } = buildJar(base);
  const s = summarise({ ...base, marbles, fill });

  it('counts marbles by kind and category, leaving slips out of categories', () => {
    expect(s.byKind.good).toBe(41);
    expect(s.resisted).toBe(1);
    expect(s.tawbah).toBe(1);
    expect(s.byKind.slipped).toBe(1);
    expect(s.byCategory.body).toBe(10 + 1 + 1 + 1); // water, resisted, tawbah, gold from water's 7-day streak
  });

  it('picks the most consistent habit as best', () => {
    expect(s.bestHabitId).toBe('quran');
  });
});

describe('sealing', () => {
  it('seals every open jar from an earlier month, oldest first', () => {
    expect(jarsToSeal(['2027-01', '2026-11', '2026-12'], '2027-01')).toEqual(['2026-11', '2026-12']);
    expect(jarsToSeal(['2026-12'], '2026-12')).toEqual([]);
  });
});
