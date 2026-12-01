import type { ContentItem } from '../../content/types';

export interface ContentReviewSummary {
  total: number;
  approved: number;
  pending: number;
  /** Every non-rejected item has been approved by a reviewer. */
  allReviewed: boolean;
}

/** How much of the bundled ayat/hadith/duas a qualified reviewer has approved. */
export function contentReviewSummary(items: readonly Pick<ContentItem, 'reviewStatus'>[]): ContentReviewSummary {
  const live = items.filter((i) => i.reviewStatus !== 'rejected');
  const approved = live.filter((i) => i.reviewStatus === 'approved').length;
  return { total: live.length, approved, pending: live.length - approved, allReviewed: live.length > 0 && approved === live.length };
}

/** "1.0.0", falling back when the build has no version. */
export function versionLabel(version: string | null | undefined): string {
  return version && version.trim() ? version.trim() : '—';
}

/** The typed confirmation for delete-everything matches (trimmed, any case). */
export function confirmWordMatches(input: string, word: string): boolean {
  return input.trim().toLocaleUpperCase() === word.trim().toLocaleUpperCase() && word.trim().length > 0;
}
