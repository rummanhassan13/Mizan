import { weekday } from './dates';
import type { ExcusedPeriod, Habit, HijriLookup, LocalDate } from './types';

/** Whether the habit exists on this date (created, not yet archived). */
export function isActive(habit: Habit, date: LocalDate): boolean {
  if (date < habit.createdOn) return false;
  if (habit.archivedOn && date >= habit.archivedOn) return false;
  return true;
}

/** Whether the habit is due on this date. Bad habits are watched every day. */
export function isScheduled(habit: Habit, date: LocalDate, hijri: HijriLookup): boolean {
  if (!isActive(habit, date)) return false;
  if (habit.kind === 'bad') return true;
  const s = habit.schedule;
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

export function target(habit: Habit): number {
  return Math.max(1, habit.targetCount ?? 1);
}

/** Marbles a fully consistent user earns from this habit on one scheduled day. */
export function expectedUnits(habit: Habit): number {
  if (habit.kind === 'bad') return 1;
  return habit.marblePerUnit ? target(habit) : 1;
}
