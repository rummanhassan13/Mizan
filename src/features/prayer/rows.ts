import { isFriday } from '../common';
import type { LocalDate } from '../../engine/types';
import type { PrayerName } from '../../prayer/times';
import type { PrayerState, TodayPrayers } from '../../prayer/today';

/**
 * Pure logic for the prayer times tab: what each row shows and what a tap
 * does. Each salah log says which prayer it was for, so a tap on a prayer
 * whose time has begun logs that prayer, and a long-press on a logged prayer
 * undoes that prayer (not just the newest log). Logs from before per-prayer
 * logging count in order from Fajr (see `prayerLogsOn`).
 */

export type RowAction =
  /** Log this prayer: its time has begun and it isn't logged yet. */
  | 'log'
  /** This prayer is logged: long-press (or the undo action) takes it back. */
  | 'undo'
  | 'none';

export interface PrayerRow {
  name: PrayerName;
  time: Date;
  logged: boolean;
  state: PrayerState;
  isNext: boolean;
  /** Minutes the user shifted this prayer to match the masjid (0 when none). */
  adjustment: number;
  action: RowAction;
  /** Dhuhr on a Friday is shown as Jumu'ah. */
  jumuah: boolean;
}

export interface RowOptions {
  /** A salah habit exists (otherwise rows only show times). */
  hasSalah: boolean;
  adjustments?: Partial<Record<PrayerName, number>> | null;
  date: LocalDate;
}

/**
 * Rows for today's five prayers. A prayer whose time has not begun cannot
 * be marked yet; any other prayer can be marked, and any marked one undone.
 */
export function prayerRows(today: TodayPrayers, opts: RowOptions): PrayerRow[] {
  const friday = isFriday(opts.date);
  return today.prayers.map((p) => {
    let action: RowAction = 'none';
    if (opts.hasSalah) {
      if (p.logged) action = 'undo';
      else if (p.state !== 'upcoming') action = 'log';
    }
    return {
      name: p.name,
      time: p.time,
      logged: p.logged,
      state: p.state,
      isNext: p.isNext,
      adjustment: Math.round(opts.adjustments?.[p.name] ?? 0),
      action,
      jumuah: friday && p.name === 'dhuhr',
    };
  });
}

/** "+5" / "−3" for the adjustment badge. */
export function signedMinutes(n: number): string {
  if (n > 0) return `+${n}`;
  if (n < 0) return `−${Math.abs(n)}`;
  return '0';
}

/** Place line: "Karachi, Pakistan", the city alone, or rounded coordinates when no city is known. */
export function placeText(
  s: { city?: string | null; lat?: number | null; lng?: number | null },
  country: string | null,
): string | null {
  const city = s.city?.trim();
  if (city) return country && !city.includes(country) ? `${city}, ${country}` : city;
  if (typeof s.lat === 'number' && typeof s.lng === 'number' && Number.isFinite(s.lat) && Number.isFinite(s.lng)) {
    return `${s.lat.toFixed(2)}°, ${s.lng.toFixed(2)}°`;
  }
  return null;
}

export { isFriday };
export { nextTickDelay } from '../common';
