import type { LogIndex } from './days';
import { expectedUnits, isExcused, isScheduled } from './schedule';
import { GOLD_EVERY, streakBefore } from './streaks';
import type { ExcusedPeriod, Habit, HijriLookup, LocalDate, Period } from './types';

/** Relative size of each marble kind, in units. */
export const KIND_WEIGHT = {
  good: 1,
  intended: 0.5,
  resisted: 1,
  slipped: 1,
  tawbah: 1,
  gold: 1,
  moon: 2,
} as const;

/**
 * Jar capacity.
 *
 * Every marble earned on day `d` has size `unit(d) × weight(kind)`, as a
 * fraction of the jar's fillable area. The unit is chosen so that a user who
 * meets every scheduled habit from `d` to the end of the period fills the jar
 * exactly, gold streak marbles included:
 *
 *   unit(d) = (1 − volume expected before d) / (units expected from d to the end)
 *
 * Both terms use what was known *on* `d`: the habits that existed that day,
 * the excused periods that had started, and each habit's streak so far (to
 * project the gold marbles still to come). So adding a habit mid-month only
 * resizes future marbles, and rebuilding from logs always gives the same sizes.
 *
 * Moon marbles are not part of capacity; they settle on top of a full jar.
 */
export function unitSizes(
  period: Period,
  habits: readonly Habit[],
  excused: readonly ExcusedPeriod[],
  hijri: HijriLookup,
  index: LogIndex,
): Map<LocalDate, number> {
  const days = period.days;
  const sizes = new Map<LocalDate, number>();
  const streaks = new Map(habits.map((h) => [h.id, streakBefore(h, days, index, excused, hijri)]));
  let consumed = 0;
  let last = 1 / Math.max(1, days.length);

  days.forEach((d, i) => {
    let remaining = 0;
    let onDay = 0;
    for (const raw of habits) {
      const h = habitAsOf(raw, d);
      if (!h) continue;
      let streak = streaks.get(h.id)!.get(d) ?? 0;
      for (let k = i; k < days.length; k++) {
        const day = days[k];
        if (!isScheduled(h, day, hijri) || isExcused(h, day, excused, d)) continue;
        streak += 1;
        const units = expectedUnits(h) + (streak % GOLD_EVERY === 0 ? KIND_WEIGHT.gold : 0);
        remaining += units;
        if (k === i) onDay += units;
      }
    }
    const volume = 1 - consumed;
    const unit = remaining > 0 && volume > 0 ? volume / remaining : last;
    sizes.set(d, unit);
    last = unit;
    consumed += unit * onDay;
  });

  return sizes;
}

/** The habit as it looked on `asOf`: archives in the future weren't known yet. */
function habitAsOf(habit: Habit, asOf: LocalDate): Habit | null {
  if (habit.createdOn > asOf) return null;
  if (habit.archivedOn && habit.archivedOn <= asOf) return null;
  return habit.archivedOn ? { ...habit, archivedOn: null } : habit;
}
