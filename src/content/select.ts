import type { CategoryKey, LocalDate } from '../engine/types';
import { en } from '../i18n/resources/en';
import { ur } from '../i18n/resources/ur';
import type { ContentItem, ContentLanguage, ContentTag } from './types';

/**
 * Pure selection logic for the content pack. Every function takes the item
 * list explicitly, so it can be tested without the bundled pack.
 */

const CATEGORY_ORDER: readonly CategoryKey[] = ['huquq_allah', 'huquq_ibad', 'body', 'ilm'];

/** The tawbah dua shown first on the tawbah sheet: Sayyid al-Istighfar. */
export const SAYYID_AL_ISTIGHFAR_ID = 'bukhari-6306';

/**
 * Approved items are always visible, pending ones only when unreviewed content
 * is allowed (development builds), rejected ones never.
 */
export function isVisible(item: ContentItem, allowUnreviewed: boolean): boolean {
  if (item.reviewStatus === 'approved') return true;
  if (item.reviewStatus === 'pending') return allowUnreviewed;
  return false;
}

export function visibleItems(items: readonly ContentItem[], allowUnreviewed: boolean): ContentItem[] {
  return items.filter((i) => isVisible(i, allowUnreviewed));
}

const hasTag = (item: ContentItem, tag: ContentTag): boolean => item.tags.includes(tag);

/** Days since 1970-01-01 for a `YYYY-MM-DD` date; independent of time zone. */
export function dayNumber(date: LocalDate): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) throw new Error(`Expected a YYYY-MM-DD date, got "${date}"`);
  return Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86_400_000);
}

/** 0 = Sunday … 6 = Saturday, for a `YYYY-MM-DD` date. */
export function weekdayOf(date: LocalDate): number {
  // 1970-01-01 was a Thursday (4).
  return (((dayNumber(date) + 4) % 7) + 7) % 7;
}

/** FNV-1a 32-bit hash: small, fast and stable across platforms. */
export function stableHash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * A fixed, seed-dependent order of items. Walking it day by day shows every
 * item once before any repeats, and adding an item only shifts a few places.
 */
export function seededOrder<T extends { id: string }>(items: readonly T[], seed: string): T[] {
  return [...items].sort((a, b) => {
    const d = stableHash(`${seed}:${a.id}`) - stableHash(`${seed}:${b.id}`);
    return d !== 0 ? d : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

const at = <T>(list: readonly T[], index: number): T => list[((index % list.length) + list.length) % list.length];

export interface DailyOptions {
  /** True during Ramadan: every other day draws from Ramadan items. */
  ramadan?: boolean;
}

/**
 * The ayah or hadith of the day. Deterministic for a date and category set:
 * days rotate through the user's categories, Fridays draw from Friday items,
 * and in Ramadan every other day draws from Ramadan items. Within a pool the
 * items cycle without repeats. Duas are kept for the tawbah sheet.
 * Returns null when nothing is visible.
 */
export function pickDailyItem(
  items: readonly ContentItem[],
  date: LocalDate,
  userCategoryKeys: readonly CategoryKey[],
  options: DailyOptions = {},
): ContentItem | null {
  const pool = items.filter((i) => i.type !== 'dua' && !hasTag(i, 'tawbah_dua'));
  if (pool.length === 0) return null;
  const day = dayNumber(date);

  if (weekdayOf(date) === 5) {
    const friday = pool.filter((i) => hasTag(i, 'friday'));
    if (friday.length > 0) return at(seededOrder(friday, 'friday'), Math.floor(day / 7));
  }
  if (options.ramadan && day % 2 === 0) {
    const ramadan = pool.filter((i) => hasTag(i, 'ramadan'));
    if (ramadan.length > 0) return at(seededOrder(ramadan, 'ramadan'), Math.floor(day / 2));
  }

  const categories = CATEGORY_ORDER.filter((c) => userCategoryKeys.includes(c));
  if (categories.length === 0) return at(seededOrder(pool, 'all'), day);
  const category = at(categories, day);
  const matching = pool.filter((i) => hasTag(i, category));
  if (matching.length === 0) return at(seededOrder(pool, 'all'), day);
  return at(seededOrder(matching, category), Math.floor(day / categories.length));
}

/**
 * Mercy-focused content for straight after a slip (items tagged after_slip:
 * hope and forgiveness, never warnings). The same seed, such as the slip's
 * log id, always gives the same item. Returns null when nothing is visible.
 */
export function pickMercyItem(items: readonly ContentItem[], seed: string | number): ContentItem | null {
  const pool = seededOrder(
    items.filter((i) => hasTag(i, 'after_slip')),
    'mercy',
  );
  if (pool.length === 0) return null;
  return at(pool, stableHash(String(seed)));
}

/** All visible tawbah duas, Sayyid al-Istighfar first. */
export function pickTawbahDuas(items: readonly ContentItem[]): ContentItem[] {
  return items
    .filter((i) => hasTag(i, 'tawbah_dua'))
    .sort((a, b) => Number(b.id === SAYYID_AL_ISTIGHFAR_ID) - Number(a.id === SAYYID_AL_ISTIGHFAR_ID));
}

export interface DisplayText {
  arabic: string;
  /** The translation to show under the Arabic. */
  translation: string;
  /** Language of `translation`: falls back to English when Urdu is missing. */
  translationLanguage: ContentLanguage;
  translator: string;
  citation: string;
  /** Hadith grading, or null for the Quran. */
  grading: string | null;
}

/** What a card shows for the app language, with an English fallback. */
export function displayText(item: ContentItem, language: ContentLanguage): DisplayText {
  const useUrdu = language === 'ur' && item.urdu != null && item.translator.urdu != null;
  return {
    arabic: item.arabic,
    translation: useUrdu ? (item.urdu as string) : item.english,
    translationLanguage: useUrdu ? 'ur' : 'en',
    translator: useUrdu ? (item.translator.urdu as string) : item.translator.english,
    citation: item.citation,
    grading: item.grading,
  };
}

/** The UI's "Translation" label per app language, the same string the on-screen card uses. */
const TRANSLATION_LABEL: Record<ContentLanguage, string> = {
  en: en.dailyCard.translation,
  ur: ur.dailyCard.translation,
};

export interface ShareTextOptions {
  /** Label before the translator's name; defaults to the app language's "Translation". */
  translationLabel?: string;
}

/**
 * Plain text for the share sheet of a daily card: Arabic, translation,
 * citation, grading and translator. Only pack content, never user data.
 * `language` is the app language: it picks the translation and the label.
 */
export function shareText(item: ContentItem, language: ContentLanguage, options: ShareTextOptions = {}): string {
  const t = displayText(item, language);
  const label = options.translationLabel ?? TRANSLATION_LABEL[language];
  const lines = [t.arabic, '', t.translation, '', `— ${t.citation}`];
  if (t.grading) lines.push(t.grading);
  lines.push(`${label}: ${t.translator}`);
  return lines.join('\n');
}
