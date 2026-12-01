import { shareText } from '../../content/select';
import type { ContentItem, ContentLanguage } from '../../content/types';
import type { CategoryKey } from '../../engine/types';

/**
 * Pure helpers for the daily card (/daily) and its teaser on the jar screen.
 */

const ORDER: readonly CategoryKey[] = ['huquq_allah', 'huquq_ibad', 'body', 'ilm'];

/** Categories of the user's active habits, in fixed order, without duplicates. */
export function userCategories(
  habits: readonly { categoryKey: CategoryKey; archivedOn?: string | null }[],
): CategoryKey[] {
  const keys = new Set(habits.filter((h) => !h.archivedOn).map((h) => h.categoryKey));
  return ORDER.filter((k) => keys.has(k));
}

/**
 * What the share sheet receives: only the pack item's own text and reference
 * (Arabic, translation, citation, grading, translator). Never anything about
 * the user, their habits or their slips.
 */
export function dailyShareContent(item: ContentItem, language: ContentLanguage): { message: string; title: string } {
  return { message: shareText(item, language), title: item.citation };
}

/** i18n key for the item type label ("Ayah", "Hadith", "Dua"). */
export function itemTypeKey(item: Pick<ContentItem, 'type'>): 'dailyCard.ayah' | 'dailyCard.hadith' | 'dailyCard.dua' {
  return item.type === 'ayah' ? 'dailyCard.ayah' : item.type === 'hadith' ? 'dailyCard.hadith' : 'dailyCard.dua';
}
