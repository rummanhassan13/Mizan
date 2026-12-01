import { LOCK_TIMEOUT_OPTIONS_MS } from '../../security/lockPolicy';
import type { PrayerName } from '../../prayer/times';
import { signOf } from './offset';

/** Heads-up minutes before each adhan; 0 is off. */
export const HEADS_UP_OPTIONS: readonly number[] = [0, 5, 10, 15, 20, 30];

/** Per-prayer adjustment range in minutes, to match a local masjid. */
export const ADJUSTMENT_RANGE = { min: -30, max: 30 } as const;

export const LOCK_TIMEOUTS: readonly number[] = LOCK_TIMEOUT_OPTIONS_MS;

/** Values for `settings.adjustmentValue` ("+3 min", "−2 min"). */
export function adjustmentParts(minutes: number): { sign: string; minutes: number } {
  return { sign: signOf(minutes), minutes: Math.abs(minutes) };
}

/** Prayers whose time is moved from the calculated one. */
export function adjustedPrayers(adjustments: Partial<Record<PrayerName, number>>): PrayerName[] {
  return (Object.keys(adjustments) as PrayerName[]).filter((p) => (adjustments[p] ?? 0) !== 0);
}

/** The closest offered heads-up value, so an odd stored value still shows a selection. */
export function nearestOption(value: number, options: readonly number[]): number {
  let best = options[0];
  for (const o of options) if (Math.abs(o - value) < Math.abs(best - value)) best = o;
  return best;
}

/** Lock timeout as whole minutes (0 = immediately). */
export function timeoutMinutes(ms: number): number {
  return Math.round(ms / 60_000);
}
