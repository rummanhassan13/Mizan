import { weekday } from './dates';
import type { ExcusedPeriod, Habit, HabitRules, HijriLookup, LocalDate } from './types';

/** Hijri month of Ramadan. */
export const RAMADAN_MONTH = 9;

/** Whether the habit exists on this date (created, not archived, not in an earlier archived stretch). */
export function isActive(habit: Habit, date: LocalDate): boolean {
  if (date < habit.createdOn) return false;
  if (habit.archivedOn && date >= habit.archivedOn) return false;
  if (habit.pauses?.some((p) => p.from <= date && date < p.to)) return false;
  return true;
}

/** The rules (schedule, target, marblePerUnit) the habit followed on this date. */
export function rulesOn(habit: Habit, date: LocalDate): HabitRules {
  const past = habit.pastRules;
  if (!past?.length || date > past[past.length - 1].until) return habit;
  return past.find((r) => date <= r.until) ?? habit;
}

/**
 * The habit as it was on this date: the same record with that day's rules.
 * Returns the habit itself when its current rules applied.
 */
export function habitOn<H extends Habit>(habit: H, date: LocalDate): H {
  const r = rulesOn(habit, date);
  if (r === habit) return habit;
  return { ...habit, schedule: r.schedule, targetCount: r.targetCount, marblePerUnit: r.marblePerUnit };
}

/** Whether a seasonal habit is in season on this date. Non-seasonal habits always are. */
export function inSeason(habit: Habit, date: LocalDate, hijri: HijriLookup): boolean {
  if (habit.season === 'ramadan') return hijri(date).month === RAMADAN_MONTH;
  return true;
}

/**
 * Whether the habit is due on this date, by the rules it had that day.
 * Bad habits are watched every day; seasonal habits only in their season.
 */
export function isScheduled(habit: Habit, date: LocalDate, hijri: HijriLookup): boolean {
  if (!isActive(habit, date)) return false;
  if (!inSeason(habit, date, hijri)) return false;
  if (habit.kind === 'bad') return true;
  const s = rulesOn(habit, date).schedule;
  switch (s.type) {
    case 'daily':
      return true;
    case 'weekdays':
      return s.days.includes(weekday(date));
    case 'sunnah':
      if (s.rule === 'mon_thu') {
        const w = weekday(date);
        return w === 1 || w === 4;
      }
      {
        const d = hijri(date).day;
        return d >= 13 && d <= 15;
      }
  }
}

/** Whether an excused period pauses this habit on this date. */
export function isExcused(
  habit: Habit,
  date: LocalDate,
  periods: readonly ExcusedPeriod[],
  knownOn?: LocalDate,
): boolean {
  return periods.some(
    (p) =>
      // A period only counts once it has started; this keeps capacity
      // calculations "as of" a given day reproducible on rebuild.
      (knownOn === undefined || p.start <= knownOn) &&
      p.start <= date &&
      (p.end === null || date <= p.end) &&
      (p.scope === 'all' || habit.excuseGroup === 'salah_fasting'),
  );
}

/** The daily target: the current one, or the one in force on `date` when given. */
export function target(habit: Habit, date?: LocalDate): number {
  const r = date ? rulesOn(habit, date) : habit;
  return Math.max(1, r.targetCount ?? 1);
}

/** Marbles a fully consistent user earns from this habit on one scheduled day (on `date`'s rules when given). */
export function expectedUnits(habit: Habit, date?: LocalDate): number {
  if (habit.kind === 'bad') return 1;
  const r = date ? rulesOn(habit, date) : habit;
  return r.marblePerUnit ? target(habit, date) : 1;
}
