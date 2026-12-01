import { clampOffset, formatHijri, toHijri, type CalendarLanguage } from '../calendar/hijri';
import { CATEGORIES } from '../data/presets';
import { weekday } from '../engine/dates';
import type { CategoryKey, LocalDate } from '../engine/types';

/**
 * Small pure helpers shared by more than one feature folder. Kept here once
 * instead of copied per screen; the feature modules re-export them under
 * their existing names.
 */

/** The four categories in their fixed display order. */
export const CATEGORY_ORDER: readonly CategoryKey[] = CATEGORIES.map((c) => c.key);

/** True when `date` is a Friday (Dhuhr shows as Jumu'ah). */
export function isFriday(date: LocalDate): boolean {
  return weekday(date) === 5;
}

/**
 * Milliseconds until a countdown label next changes. Labels show seconds
 * only in the last minute ("45s"), otherwise whole minutes ("2h 14m").
 * Always at least 250 ms, so a stalled clock never spins.
 */
export function nextTickDelay(totalMs: number): number {
  if (totalMs <= 0) return 1000;
  if (totalMs <= 60_000) return Math.max(250, totalMs % 1000 || 1000);
  // Minutes round down, so the label changes when the remainder crosses a minute.
  const intoMinute = totalMs % 60_000;
  return Math.max(250, (intoMinute || 60_000) + 20);
}

export type TemplateVars = Record<string, string | number>;

/** Fills `{{name}}` placeholders; unknown ones are left as they are. */
export function fillTemplate(template: string, vars: TemplateVars = {}): string {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** Today's Hijri date as it reads with `offset` (clamped to −2…+2), e.g. "12 Rajab 1448". */
export function hijriPreview(today: LocalDate, offset: number, language: CalendarLanguage): string {
  return formatHijri(toHijri(today, clampOffset(offset)), language);
}
