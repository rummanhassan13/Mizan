import { CATEGORIES } from '../data/presets';
import type { CategoryKey } from '../engine/types';
import type { CategoryRecord } from './types';

/** Colour family name per category (see the plan's palette). */
export const COLOUR_FAMILY: Record<CategoryKey, string> = {
  huquq_allah: 'emerald',
  huquq_ibad: 'saffron',
  body: 'turquoise',
  ilm: 'lapis',
};

/** The four fixed categories, as stored in the `categories` table. */
export const CATEGORY_ROWS: readonly CategoryRecord[] = CATEGORIES.map((c) => ({
  key: c.key,
  name: c.name,
  colourFamily: COLOUR_FAMILY[c.key],
  sort: c.sort,
}));
