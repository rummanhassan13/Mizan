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

/** True when the period has no end yet or ends today or later. */
export function isOpen(p: ExcusedLike, today: LocalDate): boolean {
  return p.end == null || p.end >= today;
}

/** The open period (latest start first) and the finished ones, newest first. */
export function splitExcused<P extends ExcusedLike>(periods: readonly P[], today: LocalDate): { open: P[]; past: P[] } {
  const sorted = [...periods].sort((a, b) => (a.start === b.start ? (b.end ?? '9999') .localeCompare(a.end ?? '9999') : b.start.localeCompare(a.start)));
  return { open: sorted.filter((p) => isOpen(p, today)), past: sorted.filter((p) => !isOpen(p, today)) };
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
