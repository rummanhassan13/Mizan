import type { CategoryKey, LocalDate } from '../engine/types';
import packJson from './pack.json';
import { parseContentPack } from './pack';
import { buildReportLink, DEFAULT_ISSUES_URL } from './report';
import {
  isVisible,
  pickDailyItem,
  pickMercyItem,
  pickTawbahDuas,
  type DailyOptions,
} from './select';
import type { ContentItem, ContentPack } from './types';

/**
 * The content pack: daily ayah/hadith card, mercy content after a slip and the
 * tawbah dua. Every item is fetched from referenced sources and must be
 * approved by a qualified reviewer before production builds show it
 * (see src/content/README.md).
 */

export * from './types';
export { parseContentPack, isContentItem, ContentPackError } from './pack';
export { buildReportLink, DEFAULT_ISSUES_URL, type ReportTarget } from './report';
export {
  displayText,
  shareText,
  isVisible,
  SAYYID_AL_ISTIGHFAR_ID,
  type DailyOptions,
  type DisplayText,
} from './select';

export interface ContentConfig {
  /**
   * Show items still awaiting review. Defaults to true in development builds
   * and false in production, so unreviewed text never ships to users.
   */
  allowUnreviewed: boolean;
  /** Address for "report an issue"; when null the link opens the issue page. */
  reportEmail: string | null;
  /** Issue page used when reportEmail is null. */
  issuesUrl: string;
}

const isDev = (): boolean => (globalThis as { __DEV__?: boolean }).__DEV__ === true;

let config: ContentConfig = {
  allowUnreviewed: isDev(),
  reportEmail: null,
  issuesUrl: DEFAULT_ISSUES_URL,
};

let pack: ContentPack = parseContentPack(packJson);

/** Changes content settings (e.g. `configureContent({ allowUnreviewed: false })`). */
export function configureContent(patch: Partial<ContentConfig>): ContentConfig {
  config = { ...config, ...patch };
  return config;
}

export function getContentConfig(): ContentConfig {
  return config;
}

/** The loaded pack, including unreviewed items (for a review screen or tests). */
export function getContentPack(): ContentPack {
  return pack;
}

/**
 * Replaces the loaded pack, e.g. with an over-the-air content update.
 * The input is validated with parseContentPack; returns the new pack.
 */
export function loadContentPack(input: unknown): ContentPack {
  pack = parseContentPack(input);
  return pack;
}

/** Items the current build may show (approved, plus pending when allowed). */
export function visibleContent(): ContentItem[] {
  return pack.items.filter((i) => isVisible(i, config.allowUnreviewed));
}

/** A visible item by id, or null. */
export function getContentItem(id: string): ContentItem | null {
  const item = pack.items.find((i) => i.id === id);
  return item && isVisible(item, config.allowUnreviewed) ? item : null;
}

/**
 * The ayah or hadith of the day for `date` (`YYYY-MM-DD`), matched to the
 * user's categories. Same inputs, same card. Null when nothing is visible.
 */
export function dailyItem(
  date: LocalDate,
  userCategoryKeys: readonly CategoryKey[],
  options?: DailyOptions,
): ContentItem | null {
  return pickDailyItem(visibleContent(), date, userCategoryKeys, options);
}

/**
 * Mercy-focused content for after a slip (e.g. 39:53), never a warning.
 * Pass the slip's log id as the seed so the card stays the same for that slip.
 */
export function mercyItem(seed: string | number): ContentItem | null {
  return pickMercyItem(visibleContent(), seed);
}

/** The dua for the tawbah sheet: Sayyid al-Istighfar when visible. */
export function tawbahDua(): ContentItem | null {
  return pickTawbahDuas(visibleContent())[0] ?? null;
}

/** Every visible tawbah dua, Sayyid al-Istighfar first. */
export function tawbahDuas(): ContentItem[] {
  return pickTawbahDuas(visibleContent());
}

/** "Report an issue" link for a card; carries only the item id and pack version. */
export function reportIssueLink(itemId: string): string {
  return buildReportLink(itemId, pack.version, { email: config.reportEmail, issuesUrl: config.issuesUrl });
}
