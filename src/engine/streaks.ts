import { addDays, eachDay, minDate } from './dates';
import { dayState, isMet, type LogIndex } from './days';
import { isExcused, isScheduled } from './schedule';
import type { ExcusedPeriod, Habit, HijriLookup, LocalDate } from './types';

export const GOLD_EVERY = 7;

export interface StreakInfo {
  /** Consecutive met scheduled days ending today (or yesterday, if today isn't done yet). */
  current: number;
  /** Dates on which a gold marble was earned (every 7th day of a streak). */
  goldDates: LocalDate[];
}

/**
 * Walks the habit's scheduled days from creation to `today`.
 *
 * - A met day extends the streak, and every 7th consecutive one earns gold.
 * - An unmet day resets it, except today (the day isn't over yet).
 * - An excused, unmet day is skipped: it neither counts nor breaks.
 * - Days the habit isn't scheduled on are skipped (Mon/Thu fasts streak across the week).
 */
export function streakInfo(
  habit: Habit,
  index: LogIndex,
  excused: readonly ExcusedPeriod[],
  today: LocalDate,
  hijri: HijriLookup,
): StreakInfo {
  let current = 0;
  const goldDates: LocalDate[] = [];
  const end = habit.archivedOn && habit.archivedOn <= today ? addDays(habit.archivedOn, -1) : today;

  for (const d of eachDay(habit.createdOn, end)) {
    if (!isScheduled(habit, d, hijri)) continue;
    const met = isMet(habit, dayState(index, habit.id, d));
    if (met) {
      current += 1;
      if (current % GOLD_EVERY === 0) goldDates.push(d);
      continue;
    }
    if (d === today) continue;
    if (isExcused(habit, d, excused)) continue;
    current = 0;
  }

  return { current, goldDates };
}

/**
 * The habit's streak at the start of each requested date (i.e. through the
 * previous day). Used to project how many gold marbles a fully consistent
 * user would still earn, so the jar's capacity can make room for them.
 */
export function streakBefore(
  habit: Habit,
  dates: readonly LocalDate[],
  index: LogIndex,
  excused: readonly ExcusedPeriod[],
  hijri: HijriLookup,
): Map<LocalDate, number> {
  const out = new Map<LocalDate, number>();
  if (dates.length === 0) return out;
  const wanted = new Set(dates);
  const last = dates[dates.length - 1];
  let current = 0;
  for (const d of eachDay(minDate(habit.createdOn, dates[0]), last)) {
    if (wanted.has(d)) out.set(d, current);
    if (!isScheduled(habit, d, hijri)) continue;
    if (isMet(habit, dayState(index, habit.id, d))) current += 1;
    else if (!isExcused(habit, d, excused)) current = 0;
  }
  return out;
}

/** Scheduled days in `days` the habit was expected on (excused-and-unmet days don't count). */
export function expectedDays(
  habit: Habit,
  days: readonly LocalDate[],
  index: LogIndex,
  excused: readonly ExcusedPeriod[],
  hijri: HijriLookup,
): { expected: LocalDate[]; met: LocalDate[] } {
  const expected: LocalDate[] = [];
  const met: LocalDate[] = [];
  for (const d of days) {
    if (!isScheduled(habit, d, hijri)) continue;
    const m = isMet(habit, dayState(index, habit.id, d));
    if (!m && isExcused(habit, d, excused)) continue;
    expected.push(d);
    if (m) met.push(d);
  }
  return { expected, met };
}
