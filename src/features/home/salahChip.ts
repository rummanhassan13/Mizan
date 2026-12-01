import type { LocalDate, Log } from '../../engine/types';
import type { LogOutcome, MizanActions } from '../../store/types';
import { prayerTimesFor, type PrayerName } from '../../prayer/times';
import { locationFrom, prayerLogsOn, prayerSettingsFrom, prayerToLog, type PrayerSettingsSource } from '../../prayer/today';

/**
 * Which prayer a tap on the salah chip (jar screen) logs: the first unlogged
 * prayer whose time has begun today, or the first unlogged one in order when
 * no location is set (so there are no times) or none has begun yet. Null when
 * all five are logged; the chip then logs a plain extra unit, as before.
 */
export function salahChipPrayer(
  d: { logs: readonly Log[]; settings: PrayerSettingsSource },
  habitId: string,
  today: LocalDate,
  now: Date,
): PrayerName | null {
  const logged = prayerLogsOn(d.logs, habitId, today);
  const location = locationFrom(d.settings);
  let starts: Partial<Record<PrayerName, Date>> | null = null;
  if (location) {
    try {
      starts = prayerTimesFor(location, today, prayerSettingsFrom(d.settings));
    } catch {
      // Times can't be worked out here today (extreme latitude): fall back to order.
      starts = null;
    }
  }
  return prayerToLog(logged, starts, now);
}

/** Whether a habit is the five daily salah (the `salah` preset). */
export function isSalahHabit(habit: { presetKey?: string | null }): boolean {
  return habit.presetKey === 'salah';
}

/**
 * A one-tap "done" on a habit chip (jar screen and onboarding finale). For
 * salah it logs the prayer `salahChipPrayer` picks, so the log says which
 * prayer it was; for every other habit (and once all five prayers are in) it
 * is a plain `logDone`. The outcome's `log.prayer` says what was logged.
 */
export function logChipDone(
  actions: Pick<MizanActions, 'logDone' | 'logPrayer'>,
  state: { logs: readonly Log[]; settings: PrayerSettingsSource; today: LocalDate },
  habit: { id: string; presetKey?: string | null },
  now: Date,
): LogOutcome {
  const prayer = isSalahHabit(habit) ? salahChipPrayer(state, habit.id, state.today, now) : null;
  return (prayer ? actions.logPrayer(habit.id, prayer) : null) ?? actions.logDone(habit.id);
}
