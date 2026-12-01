import { eachDay, gregorianMonthDays } from '../dates';
import type { Habit, HijriLookup, LocalDate, Log, Period } from '../types';

/** A stand-in Hijri lookup: the Hijri day equals the Gregorian day of month. */
export const fakeHijri: HijriLookup = (date) => ({
  year: 1448,
  month: 6,
  day: Number(date.slice(8, 10)),
});

export const december: Period = { mode: 'gregorian', key: '2026-12', days: gregorianMonthDays(2026, 12) };
export const january: Period = { mode: 'gregorian', key: '2027-01', days: gregorianMonthDays(2027, 1) };

export function habit(over: Partial<Habit> & { id: string }): Habit {
  return {
    categoryKey: 'huquq_allah',
    kind: 'good',
    schedule: { type: 'daily' },
    shade: 0,
    createdOn: '2026-11-01',
    ...over,
  };
}

let seq = 0;
export function log(over: Partial<Log> & { habitId: string; localDate: LocalDate }): Log {
  seq += 1;
  return {
    id: `log${seq}`,
    type: 'done',
    count: 1,
    createdAt: `${over.localDate}T08:00:${String(seq % 60).padStart(2, '0')}.${String(seq).padStart(3, '0').slice(-3)}Z`,
    ...over,
  };
}

/** One `done` log per day for the habit, across an inclusive date range. */
export function doneEvery(habitId: string, start: LocalDate, end: LocalDate, count = 1): Log[] {
  return eachDay(start, end).map((d) => log({ habitId, localDate: d, count }));
}
