/**
 * "Report an issue" links for content cards. The link carries only the item
 * id and the pack version: no name, no habits, no device details.
 */

/** Default destination: a new issue on the project's repository. */
export const DEFAULT_ISSUES_URL = 'https://github.com/rummanhassan13/Mizan/issues/new';

export interface ReportTarget {
  /** When set, reports open the mail app addressed here instead of the issue page. */
  email?: string | null;
  /** A "new issue" page URL that accepts `title` and `body` query parameters. */
  issuesUrl?: string;
}

const enc = encodeURIComponent;

/** Builds a mailto: or issue-page link for reporting a problem with one content item. */
export function buildReportLink(itemId: string, packVersion: number, target: ReportTarget = {}): string {
  if (!/^[a-z0-9-]+$/.test(itemId)) throw new Error(`Not a content item id: "${itemId}"`);
  const subject = `Content issue: ${itemId}`;
  const body = [
    `Item: ${itemId}`,
    `Content pack: v${packVersion}`,
    '',
    'What looks wrong (text, translation, reference or grading)?',
    '',
    '(Please do not include personal details.)',
  ].join('\n');
  if (target.email) return `mailto:${target.email}?subject=${enc(subject)}&body=${enc(body)}`;
  const base = target.issuesUrl ?? DEFAULT_ISSUES_URL;
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}title=${enc(subject)}&body=${enc(body)}&labels=content`;
}
