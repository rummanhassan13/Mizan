import { addDays, diffDays, formatLocalDate, gregorianMonthDays } from '../engine/dates';
import type { HijriLookup, LocalDate, Period } from '../engine/types';

/**
 * Hijri dates: Umm al-Qura via Intl, shifted by the user's offset (−2…+2)
 * because local moon sighting often differs from the calculated calendar.
 *
 * TODO(phase-0): Hermes on Android may not support the `islamic-umalqura`
 * calendar in Intl. Verify on a device; if unsupported, swap `umalqura()`
 * for a table-based Umm al-Qura library. Everything else in this file
 * only depends on `umalqura()`.
 */

export interface HijriDate {
  year: number;
  month: number;
  day: number;
}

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

let formatter: Intl.DateTimeFormat | null = null;

function umalqura(date: LocalDate): HijriDate {
  formatter ??= new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  });
  const [y, m, d] = date.split('-').map(Number);
  const parts = formatter.formatToParts(new Date(Date.UTC(y, m - 1, d, 12)));
  const get = (t: string) => parseInt(parts.find((p) => p.type === t)?.value ?? '', 10);
  return { year: get('year'), month: get('month'), day: get('day') };
}

export function clampOffset(offset: number): number {
  return Math.max(HIJRI_OFFSET_MIN, Math.min(HIJRI_OFFSET_MAX, Math.round(offset)));
}

export function toHijri(date: LocalDate, offset = 0): HijriDate {
  return umalqura(addDays(date, clampOffset(offset)));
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

const compare = (a: HijriDate, b: HijriDate) =>
  a.year - b.year || a.month - b.month || a.day - b.day;

/** The local date on which a Hijri date falls, for the given offset. */
export function fromHijri(target: HijriDate, offset = 0): LocalDate {
  // Civil epoch of 1 Muharram 1 AH is 16 July 622 (Julian), JD 1948439.5.
  const approxDays =
    (target.year - 1) * 354.36667 + (target.month - 1) * 29.5306 + (target.day - 1);
  const ms = (1948439.5 + approxDays - 2440587.5) * 86_400_000;
  let guess = formatLocalDate(new Date(Math.round(ms / 86_400_000) * 86_400_000));
  for (let i = 0; i < 60; i++) {
    const h = toHijri(guess, offset);
    const c = compare(h, target);
    if (c === 0) return guess;
    // Jump roughly by the difference, then settle day by day.
    const diff =
      (target.year - h.year) * 354 + (target.month - h.month) * 29.5 + (target.day - h.day);
    const step = Math.abs(diff) > 3 ? Math.round(diff) : Math.sign(diff) || -c;
    guess = addDays(guess, step);
  }
  throw new Error(`Could not resolve Hijri date ${target.year}-${target.month}-${target.day}`);
}

export function hijriMonthDays(year: number, month: number, offset = 0): LocalDate[] {
  const start = fromHijri({ year, month, day: 1 }, offset);
  const days: LocalDate[] = [];
  for (let d = start; ; d = addDays(d, 1)) {
    const h = toHijri(d, offset);
    if (h.month !== month || h.year !== year) break;
    days.push(d);
  }
  return days;
}

export type MonthMode = Period['mode'];

const pad = (n: number) => String(n).padStart(2, '0');

export function periodKeyFor(date: LocalDate, mode: MonthMode, offset = 0): string {
  if (mode === 'gregorian') return date.slice(0, 7);
  const h = toHijri(date, offset);
  return `${h.year}-${pad(h.month)}`;
}

export function periodFor(key: string, mode: MonthMode, offset = 0): Period {
  const [y, m] = key.split('-').map(Number);
  const days = mode === 'gregorian' ? gregorianMonthDays(y, m) : hijriMonthDays(y, m, offset);
  return { mode, key, days };
}

/** "Rajab 1448" or "December 2026", for the jar's label. */
export function periodLabel(key: string, mode: MonthMode): string {
  const [y, m] = key.split('-').map(Number);
  if (mode === 'hijri') return `${HIJRI_MONTHS[m - 1]} ${y}`;
  const name = new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, 1)),
  );
  return `${name} ${y}`;
}

export function formatHijri(h: HijriDate): string {
  return `${h.day} ${HIJRI_MONTHS[h.month - 1]} ${h.year}`;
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
