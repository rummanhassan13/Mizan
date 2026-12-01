import type { MotivationLanguage } from './types';

/**
 * Small number and name helpers for motivation lines.
 */

const EN_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const UR_WORDS = ['صفر', 'ایک', 'دو', 'تین', 'چار', 'پانچ', 'چھ', 'سات', 'آٹھ', 'نو', 'دس', 'گیارہ', 'بارہ'];

/** "three" / "تین" for 0–12, digits beyond. */
export function numberWord(n: number, language: MotivationLanguage): string {
  const words = language === 'ur' ? UR_WORDS : EN_WORDS;
  return Number.isInteger(n) && n >= 0 && n < words.length ? words[n] : String(n);
}

/** Upper-cases the first letter (no-op for Urdu script). */
export function capitalise(s: string): string {
  return s.length ? s[0].toUpperCase() + s.slice(1) : s;
}

/** English ordinal: 1st, 2nd, 3rd, 4th, 11th, 12th, 13th, 21st… */
export function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

/** A streak length as a phrase: "Seven days", "Two weeks", "30 days". */
export function streakSpan(days: number, language: MotivationLanguage): string {
  if (days > 7 && days % 7 === 0 && days <= 28) {
    const weeks = days / 7;
    return language === 'ur' ? `${numberWord(weeks, 'ur')} ہفتے` : `${capitalise(numberWord(weeks, 'en'))} weeks`;
  }
  if (language === 'ur') return `${numberWord(days, 'ur')} دن`;
  return days <= 12 ? `${capitalise(numberWord(days, 'en'))} ${days === 1 ? 'day' : 'days'}` : `${days} days`;
}

/**
 * English habit names read better mid-sentence in lower case
 * ("Seven days of morning adhkar") unless they start with a proper noun
 * ("Quran", "Tahajjud"). Only a leading common English word is lowered.
 */
const COMMON_LEADING_WORDS = new Set([
  'morning', 'evening', 'call', 'read', 'reading', 'learn', 'attend', 'walk', 'eat', 'sleep', 'keep',
  'help', 'one', 'five', 'daily', 'water', 'fasting', 'smoking', 'junk', 'late', 'backbiting',
  'harsh', 'breaking', 'doomscrolling', 'wasting', 'delaying', 'night', 'pray', 'give', 'visit',
  'no', 'less', 'more', 'drink', 'go', 'stretch', 'write', 'study', 'memorise', 'memorize', 'recite',
]);

export function softenName(name: string, language: MotivationLanguage): string {
  if (language !== 'en') return name;
  const first = name.split(/\s+/)[0] ?? '';
  return COMMON_LEADING_WORDS.has(first.toLowerCase()) ? name[0].toLowerCase() + name.slice(1) : name;
}

/** Replaces `{{key}}` placeholders. */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (m, k: string) => (k in values ? String(values[k]) : m));
}
