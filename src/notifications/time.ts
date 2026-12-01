import { addDays, toLocalDate } from '../engine/dates';
import type { LocalDate } from '../engine/types';
import type { ClockTime, QuietHoursPrefs } from './types';

/**
 * Local-time helpers for the planner. Every clock time is in the device's
 * time zone, which is where notifications fire.
 */

export const MINUTE = 60_000;

const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Minutes after midnight for an `HH:MM` clock time, or null if malformed. */
export function clockMinutes(time: ClockTime): number | null {
  const m = CLOCK.exec(time);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** Local midnight at the start of a date. */
export function startOfLocalDay(date: LocalDate): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** The instant `minutes` after local midnight of `date` (DST-safe via the Date constructor). */
export function atMinutes(date: LocalDate, minutes: number): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, Math.floor(minutes / 60), minutes % 60);
}

/** The instant of an `HH:MM` clock time on a local date, or null if the time is malformed. */
export function atClock(date: LocalDate, time: ClockTime): Date | null {
  const minutes = clockMinutes(time);
  return minutes === null ? null : atMinutes(date, minutes);
}

/** Minutes after local midnight of an instant. */
export function minutesOfDay(at: Date): number {
  return at.getHours() * 60 + at.getMinutes();
}

/** Whether an instant falls inside quiet hours (which may wrap past midnight). */
export function inQuietHours(at: Date, quiet: QuietHoursPrefs): boolean {
  if (!quiet.enabled) return false;
  const start = clockMinutes(quiet.start);
  const end = clockMinutes(quiet.end);
  if (start === null || end === null || start === end) return false;
  const m = minutesOfDay(at);
  return start < end ? m >= start && m < end : m >= start || m < end;
}

/**
 * Moves a flexible time out of quiet hours: to just after they end or just
 * before they start, whichever is closer and still within the bounds.
 * Returns the time unchanged when it is not quiet, or null when nothing fits.
 */
export function shiftOutOfQuiet(
  preferred: Date,
  quiet: QuietHoursPrefs,
  bounds: { earliest: Date; latest: Date },
): Date | null {
  const fits = (d: Date) =>
    d.getTime() >= bounds.earliest.getTime() &&
    d.getTime() <= bounds.latest.getTime() &&
    !inQuietHours(d, quiet);
  if (fits(preferred)) return preferred;
  if (inQuietHours(preferred, quiet) === false) return null;
  const start = clockMinutes(quiet.start);
  const end = clockMinutes(quiet.end);
  if (start === null || end === null) return null;
  const day = toLocalDate(preferred);
  const candidates: Date[] = [];
  for (const d of [addDays(day, -1), day, addDays(day, 1)]) {
    candidates.push(atMinutes(d, end + 5 >= 1440 ? 1439 : end + 5));
    candidates.push(atMinutes(d, Math.max(0, start - 15)));
  }
  const ok = candidates
    .filter(fits)
    .sort(
      (a, b) =>
        Math.abs(a.getTime() - preferred.getTime()) - Math.abs(b.getTime() - preferred.getTime()),
    );
  return ok[0] ?? null;
}

/** Clamps an instant into [min, max]. */
export function clampTime(at: Date, min: Date, max: Date): Date {
  if (at.getTime() < min.getTime()) return min;
  if (at.getTime() > max.getTime()) return max;
  return at;
}

export const plusMinutes = (at: Date, minutes: number) => new Date(at.getTime() + minutes * MINUTE);
