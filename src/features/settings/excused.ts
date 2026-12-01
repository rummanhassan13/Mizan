import { formatGregorian, type CalendarLanguage } from '../../calendar/hijri';
import type { LocalDate } from '../../engine/types';

/** The parts of an excused period these helpers need (ExcusedPeriodRecord fits). */
export interface ExcusedLike {
  id: string;
  start: LocalDate;
  end: LocalDate | null;
  scope: 'all' | 'salah_fasting';
  reason?: string | null;
}

/**
 * True while the period keeps running past today: no end yet, or an end
 * after today. A period whose end is today has been ended (today itself
 * still counts as excused) and is shown as "ends today", not "ongoing".
 */
export function isOpen(p: ExcusedLike, today: LocalDate): boolean {
  return p.end == null || p.end > today;
}

/** True when the period was ended today: today is still excused, tomorrow is not. */
export function endsToday(p: ExcusedLike, today: LocalDate): boolean {
  return p.end === today;
}

/**
 * Periods grouped for the excused-days screen, each newest first: `open`
 * (still running), `endingToday` (ended today, can be resumed) and `past`.
 */
export function splitExcused<P extends ExcusedLike>(
  periods: readonly P[],
  today: LocalDate,
): { open: P[]; endingToday: P[]; past: P[] } {
  const sorted = [...periods].sort((a, b) => (a.start === b.start ? (b.end ?? '9999').localeCompare(a.end ?? '9999') : b.start.localeCompare(a.start)));
  return {
    open: sorted.filter((p) => isOpen(p, today)),
    endingToday: sorted.filter((p) => endsToday(p, today)),
    past: sorted.filter((p) => p.end != null && p.end < today),
  };
}

export type ExcusedStatus = 'on' | 'endsToday' | 'off';

/** One word for the Settings row: a period still running, one ending today, or none. */
export function excusedStatus(periods: readonly ExcusedLike[], today: LocalDate): ExcusedStatus {
  if (periods.some((p) => p.start <= today && isOpen(p, today))) return 'on';
  if (periods.some((p) => p.start <= today && endsToday(p, today))) return 'endsToday';
  return 'off';
}

/**
 * The period that "Start" should bring back instead of adding a new one: an
 * excused period of the same scope ended today. Starting a fresh one would
 * overlap it (the store keeps the existing period), so it is resumed.
 */
export function resumableToday<P extends ExcusedLike>(periods: readonly P[], scope: ExcusedLike['scope'], today: LocalDate): P | null {
  return periods.find((p) => p.scope === scope && p.start <= today && endsToday(p, today)) ?? null;
}

/** Readable start and end dates for a period ("1 December 2026"); end is null while ongoing. */
export function periodDates(p: ExcusedLike, language: CalendarLanguage): { start: string; end: string | null } {
  return { start: formatGregorian(p.start, language), end: p.end ? formatGregorian(p.end, language) : null };
}

/** Days covered so far (inclusive), counting an open period up to today. */
export function periodLength(p: ExcusedLike, today: LocalDate): number {
  const end = p.end == null || p.end > today ? today : p.end;
  const ms = Date.UTC(+end.slice(0, 4), +end.slice(5, 7) - 1, +end.slice(8, 10)) - Date.UTC(+p.start.slice(0, 4), +p.start.slice(5, 7) - 1, +p.start.slice(8, 10));
  return Math.max(1, Math.round(ms / 86_400_000) + 1);
}

/** Trims a reason; empty becomes null so nothing blank is stored. */
export function cleanReason(reason: string): string | null {
  const r = reason.trim().slice(0, 120);
  return r.length > 0 ? r : null;
}
