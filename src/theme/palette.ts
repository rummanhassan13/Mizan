import type { CategoryKey } from '../engine/types';

/** Design tokens from the plan: a quiet evening in a masjid courtyard. */
export const palette = {
  parchment: '#F6F0E4',
  nightTeal: '#0E2F36',
  ink: '#1B2430',
  lanternGold: '#C9A24B',
  ember: '#6E1F24',
  pearl: '#F4EFE6',
  crystal: '#E8F4F6',
} as const;

/**
 * Each category has a colour family; every habit inside it gets its own shade.
 * The first entry is the category's base colour.
 */
export const categoryShades: Record<CategoryKey, readonly string[]> = {
  huquq_allah: ['#1F7A5A', '#2E9E6F', '#145C43', '#4DBF8A', '#0F4A36', '#7FD3A8'],
  huquq_ibad: ['#E39B3A', '#F2B45A', '#C77E22', '#F6C982', '#B5651B', '#FFD9A0'],
  body: ['#2FA4A9', '#4FC3C4', '#1F7F86', '#7ED8D6', '#16656B', '#A6E6E2'],
  ilm: ['#2E4A9E', '#4766BF', '#22377A', '#6F8AD6', '#1A2B60', '#9DB0E6'],
};

export function shadeColour(category: CategoryKey, shade: number): string {
  const family = categoryShades[category];
  return family[((shade % family.length) + family.length) % family.length];
}

/** First shade in the family not already used by another active habit. */
export function nextFreeShade(category: CategoryKey, used: readonly number[]): number {
  const n = categoryShades[category].length;
  for (let i = 0; i < n; i++) if (!used.includes(i)) return i;
  return used.length % n;
}
