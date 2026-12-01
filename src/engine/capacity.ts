import type { LogIndex } from './days';
import { expectedUnits, habitOn, isActive, isExcused, isScheduled } from './schedule';
import { GOLD_EVERY, streakBefore } from './streaks';
import type { ExcusedPeriod, FrozenUnit, FrozenUnits, Habit, HijriLookup, LocalDate, Period } from './types';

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
 * Both terms use what was known *on* `d`: the habits that existed that day
 * with the rules they had then, the excused periods that had started, and
 * each habit's streak so far (to project the gold marbles still to come). So
 * adding a habit mid-month only resizes future marbles.
 *
 * Some later edits can't be told apart from what was known on `d` (an excused
 * period ended or deleted, a backdated one, a Hijri offset change), so the
 * store freezes each day's unit once marbles drop on it or the day passes
 * (`frozen`, see `freezeUnits`). Frozen days are taken as they are and
 * rebuilding always gives the same sizes.
 *
 * Moon marbles are not part of capacity; they settle on top of a full jar.
 */
export function unitSizes(
  period: Period,
  habits: readonly Habit[],
  excused: readonly ExcusedPeriod[],
  hijri: HijriLookup,
  index: LogIndex,
  frozen?: FrozenUnits | null,
): Map<LocalDate, number> {
  const out = new Map<LocalDate, number>();
  for (const [d, f] of capacityDays(period, habits, excused, hijri, index, frozen)) out.set(d, f.unit);
  return out;
}

/** Each day's unit and the volume it was expected to use, frozen days included as they are. */
export function capacityDays(
  period: Period,
  habits: readonly Habit[],
  excused: readonly ExcusedPeriod[],
  hijri: HijriLookup,
  index: LogIndex,
  frozen?: FrozenUnits | null,
): Map<LocalDate, FrozenUnit> {
  const days = period.days;
  const out = new Map<LocalDate, FrozenUnit>();
  let streaks: Map<string, Map<LocalDate, number>> | null = null;
  let consumed = 0;
  let last = 1 / Math.max(1, days.length);

  days.forEach((d, i) => {
    const f = frozen?.[d];
    if (f && Number.isFinite(f.unit) && Number.isFinite(f.volume)) {
      out.set(d, { unit: f.unit, volume: f.volume });
      last = f.unit;
      consumed += f.volume;
      return;
    }
    streaks ??= new Map(habits.map((h) => [h.id, streakBefore(h, days, index, excused, hijri)]));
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
    out.set(d, { unit, volume: unit * onDay });
    last = unit;
    consumed += unit * onDay;
  });

  return out;
}

/**
 * The habit as it looked on `asOf`: its rules that day, and no archive or
 * rule change after it (those weren't known yet). Null when it didn't exist.
 */
function habitAsOf(habit: Habit, asOf: LocalDate): Habit | null {
  if (!isActive(habit, asOf)) return null;
  return { ...habitOn(habit, asOf), archivedOn: null, pastRules: undefined, pauses: undefined };
}
