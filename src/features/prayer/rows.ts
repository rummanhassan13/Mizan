import { isFriday } from '../common';
import type { LocalDate, Log } from '../../engine/types';
import type { PrayerName } from '../../prayer/times';
import type { PrayerState, TodayPrayers } from '../../prayer/today';

/**
 * Pure logic for the prayer times tab: what each row shows and what a tap
 * does. Salah is one habit counted in order (Fajr first), so a tap on the
 * next unlogged prayer logs one unit, and a tap on a later one can mark the
 * prayers before it too, but only after the user confirms.
 */

export type RowAction =
  /** Log one unit: this is the next prayer to log. */
  | 'log'
  /** A later prayer: logging it means also logging the earlier unlogged ones (ask first). */
  | 'logThrough'
  /** The last logged prayer: long-press or the undo action removes it. */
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
  /** Units to log for this row's tap (1 for `log`, more for `logThrough`). */
  unitsToLog: number;
  /** Dhuhr on a Friday is shown as Jumu'ah. */
  jumuah: boolean;
}

export interface RowOptions {
  /** A salah habit exists (otherwise rows only show times). */
  hasSalah: boolean;
  /** The newest salah log today is a "done" log, so undo removes a prayer. */
  canUndoLast: boolean;
  adjustments?: Partial<Record<PrayerName, number>> | null;
  date: LocalDate;
}

/**
 * Rows for today's five prayers. A prayer whose time has not begun cannot
 * be marked yet; everything else follows the in-order counting of units.
 */
export function prayerRows(today: TodayPrayers, opts: RowOptions): PrayerRow[] {
  const logged = today.loggedCount;
  const friday = isFriday(opts.date);
  return today.prayers.map((p, i) => {
    let action: RowAction = 'none';
    let unitsToLog = 0;
    if (opts.hasSalah) {
      if (p.logged) {
        if (i === logged - 1 && opts.canUndoLast) action = 'undo';
      } else if (p.state !== 'upcoming') {
        unitsToLog = i - logged + 1;
        action = unitsToLog === 1 ? 'log' : 'logThrough';
      }
    }
    return {
      name: p.name,
      time: p.time,
      logged: p.logged,
      state: p.state,
      isNext: p.isNext,
      adjustment: Math.round(opts.adjustments?.[p.name] ?? 0),
      action,
      unitsToLog,
      jumuah: friday && p.name === 'dhuhr',
    };
  });
}

/** The prayers a `logThrough` tap would mark, earliest first. */
export function prayersToMark(rows: readonly PrayerRow[], target: PrayerName): PrayerName[] {
  const end = rows.findIndex((r) => r.name === target);
  if (end < 0) return [];
  return rows.slice(0, end + 1).filter((r) => !r.logged).map((r) => r.name);
}

/**
 * Whether undo would take back a prayer: the newest non-undone salah log
 * today must be a "done" log (not, say, an "I intended" one).
 */
export function canUndoLastPrayer(logs: readonly Log[], habitId: string, date: LocalDate): boolean {
  let latest: Log | null = null;
  for (const l of logs) {
    if (l.habitId !== habitId || l.localDate !== date || l.undoneAt) continue;
    if (!latest || l.createdAt >= latest.createdAt) latest = l;
  }
  return latest?.type === 'done';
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
