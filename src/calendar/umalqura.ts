import { formatLocalDate, parseLocalDate } from '../engine/dates';
import type { LocalDate } from '../engine/types';
import {
  UMALQURA_EPOCH_DAY,
  UMALQURA_FIRST_YEAR,
  UMALQURA_LAST_YEAR,
  UMALQURA_MONTH_MASKS,
} from './umalquraTable';

/**
 * Pure-JS Umm al-Qura calendar. Inside the table (1400–1500 AH, roughly
 * 1979–2077) it matches ICU's Umm al-Qura data exactly; outside it falls
 * back to the arithmetic (tabular, civil-epoch) Islamic calendar.
 * No Intl, so it behaves the same on Hermes, JSC and Node.
 */

export interface HijriDate {
  year: number;
  month: number;
  day: number;
}

const MS_PER_DAY = 86_400_000;

/** Days since 1970-01-01 of 1 Muharram 1 AH in the civil (tabular) calendar. */
const CIVIL_EPOCH_DAY = -492_148;

/** Day number (days since 1970-01-01) of each month start, built lazily. */
let monthStarts: number[] | null = null;

function starts(): number[] {
  if (monthStarts) return monthStarts;
  const out: number[] = [UMALQURA_EPOCH_DAY];
  let day = UMALQURA_EPOCH_DAY;
  for (const mask of UMALQURA_MONTH_MASKS) {
    for (let m = 0; m < 12; m++) {
      day += mask & (1 << m) ? 30 : 29;
      out.push(day);
    }
  }
  monthStarts = out;
  return out;
}

const toDayNumber = (date: LocalDate) => Math.round(parseLocalDate(date).getTime() / MS_PER_DAY);
const fromDayNumber = (n: number): LocalDate => formatLocalDate(new Date(n * MS_PER_DAY));

const inTableYear = (year: number) => year >= UMALQURA_FIRST_YEAR && year <= UMALQURA_LAST_YEAR;

// ---- Tabular (civil) Islamic calendar, used outside the table ----

function civilToDayNumber(year: number, month: number, day: number): number {
  return (
    day +
    Math.ceil(29.5 * (month - 1)) +
    (year - 1) * 354 +
    Math.floor((3 + 11 * year) / 30) +
    CIVIL_EPOCH_DAY -
    1
  );
}

function civilFromDayNumber(n: number): HijriDate {
  const year = Math.floor((30 * (n - CIVIL_EPOCH_DAY) + 10646) / 10631);
  const month = Math.min(
    12,
    Math.ceil((n - (29 + civilToDayNumber(year, 1, 1))) / 29.5) + 1,
  );
  const day = n - civilToDayNumber(year, month, 1) + 1;
  return { year, month, day };
}

function civilMonthLength(year: number, month: number): 29 | 30 {
  if (month % 2 === 1) return 30;
  if (month < 12) return 29;
  return (14 + 11 * year) % 30 < 11 ? 30 : 29;
}

// ---- Public API ----

/** Whether a Gregorian date falls inside the exact Umm al-Qura table. */
export function isInUmalquraTable(date: LocalDate): boolean {
  const n = toDayNumber(date);
  const s = starts();
  return n >= s[0] && n < s[s.length - 1];
}

/** Converts a Gregorian local date to its Umm al-Qura Hijri date (no offset). */
export function gregorianToHijri(date: LocalDate): HijriDate {
  const n = toDayNumber(date);
  const s = starts();
  if (n < s[0] || n >= s[s.length - 1]) return civilFromDayNumber(n);
  // Binary search for the last month start <= n.
  let lo = 0;
  let hi = s.length - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (s[mid] <= n) lo = mid;
    else hi = mid - 1;
  }
  return {
    year: UMALQURA_FIRST_YEAR + Math.floor(lo / 12),
    month: (lo % 12) + 1,
    day: n - s[lo] + 1,
  };
}

/** Number of days (29 or 30) in a Hijri month. */
export function hijriMonthLength(year: number, month: number): 29 | 30 {
  if (month < 1 || month > 12 || !Number.isInteger(month)) {
    throw new RangeError(`Invalid Hijri month ${month}`);
  }
  if (!inTableYear(year)) return civilMonthLength(year, month);
  const mask = UMALQURA_MONTH_MASKS[year - UMALQURA_FIRST_YEAR];
  return mask & (1 << (month - 1)) ? 30 : 29;
}

/**
 * Converts a Hijri date (no offset) to its Gregorian local date.
 * Throws a RangeError for a month outside 1–12 or a day past the month's end.
 */
export function hijriToGregorian(h: HijriDate): LocalDate {
  const length = hijriMonthLength(h.year, h.month);
  if (!Number.isInteger(h.day) || h.day < 1 || h.day > length) {
    throw new RangeError(`Invalid Hijri date ${h.year}-${h.month}-${h.day}`);
  }
  if (!inTableYear(h.year)) return fromDayNumber(civilToDayNumber(h.year, h.month, h.day));
  const index = (h.year - UMALQURA_FIRST_YEAR) * 12 + (h.month - 1);
  return fromDayNumber(starts()[index] + h.day - 1);
}
