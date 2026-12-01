import { addDays, diffDays, gregorianMonthDays } from '../engine/dates';
import type { HijriLookup, LocalDate, Period } from '../engine/types';
import { gregorianToHijri, hijriMonthLength, hijriToGregorian, type HijriDate } from './umalqura';

/**
 * Hijri dates: Umm al-Qura, shifted by the user's offset (−2…+2) because
 * local moon sighting often differs from the calculated calendar.
 *
 * The conversion is pure JS (see ./umalqura.ts and its generated table),
 * because Hermes on Android may not support Intl's `islamic-umalqura`
 * calendar. Nothing in this file touches Intl.
 */

export type { HijriDate } from './umalqura';
export { hijriMonthLength } from './umalqura';

/** UI language for month names and labels. */
export type CalendarLanguage = 'en' | 'ur';

export const HIJRI_OFFSET_MIN = -2;
export const HIJRI_OFFSET_MAX = 2;

export const HIJRI_MONTHS = [
  'Muharram',
  'Safar',
  "Rabi' al-Awwal",
  "Rabi' al-Thani",
  'Jumada al-Ula',
  'Jumada al-Akhirah',
  'Rajab',
  "Sha'ban",
  'Ramadan',
  'Shawwal',
  "Dhul Qa'dah",
  'Dhul Hijjah',
] as const;

export const RAMADAN = 9;
export const SHABAN = 8;

/** Urdu names of the Hijri months, in order. */
export const HIJRI_MONTHS_UR = [
  'محرم',
  'صفر',
  'ربیع الاول',
  'ربیع الثانی',
  'جمادی الاول',
  'جمادی الثانی',
  'رجب',
  'شعبان',
  'رمضان',
  'شوال',
  'ذوالقعدہ',
  'ذوالحجہ',
] as const;

/** English names of the Gregorian months (static, so labels never need Intl). */
export const GREGORIAN_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/** Urdu names of the Gregorian months. */
export const GREGORIAN_MONTHS_UR = [
  'جنوری',
  'فروری',
  'مارچ',
  'اپریل',
  'مئی',
  'جون',
  'جولائی',
  'اگست',
  'ستمبر',
  'اکتوبر',
  'نومبر',
  'دسمبر',
] as const;

/** Name of a Hijri month (1–12) in the given language. */
export function hijriMonthName(month: number, language: CalendarLanguage = 'en'): string {
  return (language === 'ur' ? HIJRI_MONTHS_UR : HIJRI_MONTHS)[month - 1];
}

/** Name of a Gregorian month (1–12) in the given language. */
export function gregorianMonthName(month: number, language: CalendarLanguage = 'en'): string {
  return (language === 'ur' ? GREGORIAN_MONTHS_UR : GREGORIAN_MONTHS)[month - 1];
}

export function clampOffset(offset: number): number {
  return Math.max(HIJRI_OFFSET_MIN, Math.min(HIJRI_OFFSET_MAX, Math.round(offset)));
}

/** The Hijri date of a local date, shifted by the user's offset. */
export function toHijri(date: LocalDate, offset = 0): HijriDate {
  return gregorianToHijri(addDays(date, clampOffset(offset)));
}

/** A lookup bound to an offset, in the shape the engine expects. */
export function hijriLookup(offset = 0): HijriLookup {
  const cache = new Map<LocalDate, HijriDate>();
  return (date) => {
    let h = cache.get(date);
    if (!h) {
      h = toHijri(date, offset);
      cache.set(date, h);
    }
    return h;
  };
}

/**
 * The local date on which a Hijri date falls, for the given offset.
 * Throws a RangeError for a day past the end of the month.
 */
export function fromHijri(target: HijriDate, offset = 0): LocalDate {
  return addDays(hijriToGregorian(target), -clampOffset(offset));
}

/** Every local date of a Hijri month, in order, for the given offset. */
export function hijriMonthDays(year: number, month: number, offset = 0): LocalDate[] {
  const start = fromHijri({ year, month, day: 1 }, offset);
  const length = hijriMonthLength(year, month);
  return Array.from({ length }, (_, i) => addDays(start, i));
}

export type MonthMode = Period['mode'];

const pad = (n: number) => String(n).padStart(2, '0');

export function periodKeyFor(date: LocalDate, mode: MonthMode, offset = 0): string {
  if (mode === 'gregorian') return date.slice(0, 7);
  const h = toHijri(date, offset);
  return `${h.year}-${pad(h.month)}`;
}

const PERIOD_KEY = /^(\d{4})-(0[1-9]|1[0-2])$/;

/**
 * The days of the month jar `key` (`2026-12` or `1448-07`). Throws a
 * RangeError for a malformed key, instead of looping on NaN dates.
 */
export function periodFor(key: string, mode: MonthMode, offset = 0): Period {
  const match = PERIOD_KEY.exec(key);
  if (!match) throw new RangeError(`Invalid period key: ${JSON.stringify(key)}`);
  const y = Number(match[1]);
  const m = Number(match[2]);
  const days = mode === 'gregorian' ? gregorianMonthDays(y, m) : hijriMonthDays(y, m, offset);
  return { mode, key, days };
}

/** "Rajab 1448" or "December 2026", for the jar's label. */
export function periodLabel(key: string, mode: MonthMode, language: CalendarLanguage = 'en'): string {
  const [y, m] = key.split('-').map(Number);
  if (mode === 'hijri') return `${hijriMonthName(m, language)} ${y}`;
  return `${gregorianMonthName(m, language)} ${y}`;
}

/** "12 Rajab 1448" (English) or "12 رجب 1448" (Urdu), for the header. */
export function formatHijri(h: HijriDate, language: CalendarLanguage = 'en'): string {
  return `${h.day} ${hijriMonthName(h.month, language)} ${h.year}`;
}

/** "1 December 2026" (English) or "1 دسمبر 2026" (Urdu), for the header. */
export function formatGregorian(date: LocalDate, language: CalendarLanguage = 'en'): string {
  const [y, m, d] = date.split('-').map(Number);
  return `${d} ${gregorianMonthName(m, language)} ${y}`;
}

export interface RamadanCountdown {
  /** Expected first day of the next (or current) Ramadan; subject to moon sighting. */
  start: LocalDate;
  daysUntil: number;
  inRamadan: boolean;
  /** 1-based day of Ramadan when in Ramadan. */
  dayOfRamadan: number | null;
  /** The card grows more prominent from 1 Sha'ban. */
  prominent: boolean;
  /** Set on the days a countdown nudge is due. */
  nudge: 30 | 10 | 3 | 1 | null;
}

export function ramadanCountdown(today: LocalDate, offset = 0): RamadanCountdown {
  const h = toHijri(today, offset);
  if (h.month === RAMADAN) {
    const start = fromHijri({ year: h.year, month: RAMADAN, day: 1 }, offset);
    return {
      start,
      daysUntil: 0,
      inRamadan: true,
      dayOfRamadan: diffDays(start, today) + 1,
      prominent: true,
      nudge: null,
    };
  }
  const year = h.month < RAMADAN ? h.year : h.year + 1;
  const start = fromHijri({ year, month: RAMADAN, day: 1 }, offset);
  const daysUntil = diffDays(today, start);
  const nudge = ([30, 10, 3, 1] as const).find((n) => n === daysUntil) ?? null;
  return {
    start,
    daysUntil,
    inRamadan: false,
    dayOfRamadan: null,
    prominent: h.month === SHABAN,
    nudge,
  };
}

/**
 * When the user confirms the actual first day of Ramadan, returns the
 * Hijri offset that makes that day 1 Ramadan (clamped to −2…+2).
 */
export function offsetForConfirmedRamadan(confirmedFirstDay: LocalDate): number {
  const h = toHijri(confirmedFirstDay, 0);
  const year = h.month > RAMADAN ? h.year + 1 : h.year;
  const calculated = fromHijri({ year, month: RAMADAN, day: 1 }, 0);
  // Near the start of Ramadan the calculated year is the same; pick the closest.
  return clampOffset(diffDays(confirmedFirstDay, calculated));
}
