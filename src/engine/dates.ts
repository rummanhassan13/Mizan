import type { LocalDate } from './types';

/**
 * Pure helpers for `YYYY-MM-DD` local dates. Arithmetic runs in UTC so
 * daylight-saving shifts can never skip or repeat a day.
 */

const MS_PER_DAY = 86_400_000;

export function parseLocalDate(date: LocalDate): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatLocalDate(date: Date): LocalDate {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** The local calendar date of an instant, in the device's time zone. */
export function toLocalDate(instant: Date): LocalDate {
  const y = instant.getFullYear();
  const m = String(instant.getMonth() + 1).padStart(2, '0');
  const d = String(instant.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(date: LocalDate, days: number): LocalDate {
  return formatLocalDate(new Date(parseLocalDate(date).getTime() + days * MS_PER_DAY));
}

/** Whole days from `a` to `b` (positive when b is later). */
export function diffDays(a: LocalDate, b: LocalDate): number {
  return Math.round((parseLocalDate(b).getTime() - parseLocalDate(a).getTime()) / MS_PER_DAY);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekday(date: LocalDate): number {
  return parseLocalDate(date).getUTCDay();
}

/** Inclusive range of dates. Empty if end < start. */
export function eachDay(start: LocalDate, end: LocalDate): LocalDate[] {
  const out: LocalDate[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
}

export function minDate(a: LocalDate, b: LocalDate): LocalDate {
  return a < b ? a : b;
}

export function maxDate(a: LocalDate, b: LocalDate): LocalDate {
  return a > b ? a : b;
}

/** Days of the Gregorian month containing `date`. */
export function gregorianMonthDays(year: number, month: number): LocalDate[] {
  const start = formatLocalDate(new Date(Date.UTC(year, month - 1, 1)));
  const end = formatLocalDate(new Date(Date.UTC(year, month, 0)));
  return eachDay(start, end);
}
