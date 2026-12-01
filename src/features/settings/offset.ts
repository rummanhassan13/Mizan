import { HIJRI_OFFSET_MAX, HIJRI_OFFSET_MIN, type CalendarLanguage } from '../../calendar/hijri';
import type { LocalDate } from '../../engine/types';
import { hijriPreview } from '../common';

export { hijriPreview };

/** Hijri offset choices, −2…+2 days. */
export const OFFSET_RANGE = { min: HIJRI_OFFSET_MIN, max: HIJRI_OFFSET_MAX } as const;

/** "+" for positive, "−" (minus sign) for negative, "" for zero. */
export function signOf(n: number): string {
  return n > 0 ? '+' : n < 0 ? '−' : '';
}

/** Every offset choice with the date it gives today, for a picker. */
export function offsetPreviews(today: LocalDate, language: CalendarLanguage): { offset: number; date: string }[] {
  const out: { offset: number; date: string }[] = [];
  for (let o = OFFSET_RANGE.min; o <= OFFSET_RANGE.max; o++) out.push({ offset: o, date: hijriPreview(today, o, language) });
  return out;
}
