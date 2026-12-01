import { buildJar } from '../jar';
import { unitSizes } from '../capacity';
import { indexLogs } from '../days';
import { isExcused, isScheduled } from '../schedule';
import type { ExcusedPeriod, Habit, Log } from '../types';
import { december, doneEvery, fakeHijri, habit, log } from './helpers';

const today = '2026-12-31';

/** Logs that meet every scheduled day of every habit in December. */
function fullConsistency(habits: Habit[], excused: ExcusedPeriod[] = []): Log[] {
  const logs: Log[] = [];
  for (const h of habits) {
    for (const d of december.days) {
      if (!isScheduled(h, d, fakeHijri) || isExcused(h, d, excused)) continue;
      if (h.kind === 'bad') logs.push(log({ habitId: h.id, localDate: d, type: 'resisted' }));
      else logs.push(log({ habitId: h.id, localDate: d, count: h.targetCount ?? 1 }));
    }
  }
  return logs;
}

const fillOf = (habits: Habit[], logs: Log[], excused: ExcusedPeriod[] = []) =>
  buildJar({ habits, logs, excused, period: december, today, hijri: fakeHijri }).fill;

describe('jar capacity', () => {
  it('fills exactly when a single daily habit is met every day', () => {
    const habits = [habit({ id: 'a' })];
    expect(fillOf(habits, doneEvery('a', '2026-12-01', '2026-12-31'))).toBeCloseTo(1, 10);
  });

  it('fills exactly with a mix of salah pips, counts, Mon/Thu fasts and bad habits', () => {
    const habits = [
      habit({ id: 'salah', targetCount: 5, marblePerUnit: true, excuseGroup: 'salah_fasting' }),
      habit({ id: 'water', targetCount: 8, categoryKey: 'body' }),
      habit({ id: 'fast', schedule: { type: 'sunnah', rule: 'mon_thu' } }),
      habit({ id: 'halaqah', schedule: { type: 'weekdays', days: [5] }, categoryKey: 'ilm' }),
      habit({ id: 'smoke', kind: 'bad', categoryKey: 'body' }),
    ];
    expect(fillOf(habits, fullConsistency(habits))).toBeCloseTo(1, 10);
  });

  it('makes room for the gold marbles a perfect month would earn', () => {
    // 31 daily marbles + 4 gold (days 7, 14, 21, 28) = 35 units.
    const habits = [habit({ id: 'a', createdOn: '2026-12-01' })];
    const fill = fillOf(habits, doneEvery('a', '2026-12-01', '2026-12-15'));
    expect(fill).toBeCloseTo((15 + 2) / 35, 10);
  });

  it('accounts for a streak carried in from last month', () => {
    // Streak of 5 on 1 Dec, so gold lands on 2, 9, 16, 23 and 30 Dec.
    const habits = [habit({ id: 'a', createdOn: '2026-11-26' })];
    const logs = doneEvery('a', '2026-11-26', '2026-12-31');
    const { marbles, fill } = buildJar({ habits, logs, excused: [], period: december, today, hijri: fakeHijri });
    expect(marbles.filter((m) => m.kind === 'gold')).toHaveLength(5);
    expect(fill).toBeCloseTo(1, 10);
  });

  it('a habit added mid-month resizes only future marbles and still fills exactly', () => {
    const a = habit({ id: 'a' });
    const b = habit({ id: 'b', createdOn: '2026-12-16' });
    const index = indexLogs(fullConsistency([a, b]));
    const before = unitSizes(december, [a], [], fakeHijri, index);
    const after = unitSizes(december, [a, b], [], fakeHijri, index);
    for (const d of december.days.filter((d) => d < '2026-12-16')) {
      expect(after.get(d)).toBeCloseTo(before.get(d)!, 12);
    }
    expect(after.get('2026-12-16')!).toBeLessThan(before.get('2026-12-16')!);
    expect(fillOf([a, b], fullConsistency([a, b]))).toBeCloseTo(1, 10);
  });

  it('still fills exactly when an excused period pauses salah', () => {
    const habits = [
      habit({ id: 'salah', targetCount: 5, marblePerUnit: true, excuseGroup: 'salah_fasting' }),
      habit({ id: 'dhikr' }),
    ];
    const excused: ExcusedPeriod[] = [
      { id: 'e', start: '2026-12-10', end: '2026-12-16', scope: 'salah_fasting' },
    ];
    expect(fillOf(habits, fullConsistency(habits, excused), excused)).toBeCloseTo(1, 10);
  });

  it('an archived habit stops being expected from the day it was archived', () => {
    const a = habit({ id: 'a' });
    const b = habit({ id: 'b', archivedOn: '2026-12-11' });
    const logs = [
      ...doneEvery('a', '2026-12-01', '2026-12-31'),
      ...doneEvery('b', '2026-12-01', '2026-12-10'),
    ];
    expect(fillOf([a, b], logs)).toBeCloseTo(1, 10);
  });
});
