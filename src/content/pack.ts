import type { ContentItem, ContentPack, ContentType, ReviewStatus } from './types';

/**
 * Validates a content pack loaded from JSON (the bundled pack, or a future
 * over-the-air update). Malformed items are dropped, never patched, so a bad
 * update can't put half-formed religious text on screen.
 */

export class ContentPackError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ContentPackError';
  }
}

const TYPES: readonly ContentType[] = ['ayah', 'hadith', 'dua'];
const STATUSES: readonly ReviewStatus[] = ['pending', 'approved', 'rejected'];
const ARABIC_SCRIPT = /[؀-ۿ]/;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const isOptText = (v: unknown): v is string | null => v === null || isText(v);

/** True when `v` is a complete, well-formed content item. */
export function isContentItem(v: unknown): v is ContentItem {
  if (!isObj(v)) return false;
  const translator = v.translator;
  return (
    isText(v.id) &&
    TYPES.includes(v.type as ContentType) &&
    isText(v.arabic) &&
    ARABIC_SCRIPT.test(v.arabic) &&
    isText(v.english) &&
    isOptText(v.urdu) &&
    isText(v.source) &&
    isText(v.reference) &&
    isText(v.citation) &&
    isOptText(v.grading) &&
    (v.type === 'ayah' || (v.type === 'dua' && v.source === 'Quran') || isText(v.grading)) &&
    isText(v.arabicSource) &&
    isObj(translator) &&
    isText(translator.english) &&
    isOptText(translator.urdu) &&
    isText(v.licence) &&
    isText(v.sourceUrl) &&
    Array.isArray(v.tags) &&
    v.tags.every((t) => typeof t === 'string') &&
    isText(v.textHash) &&
    STATUSES.includes(v.reviewStatus as ReviewStatus) &&
    isOptText(v.reviewedBy) &&
    isOptText(v.reviewedAt ?? null) &&
    (v.reviewStatus !== 'approved' || isText(v.reviewedBy))
  );
}

/**
 * Parses an unknown JSON value into a ContentPack. Throws ContentPackError if
 * the envelope is wrong; silently drops individual malformed items and items
 * with duplicate ids (the first wins).
 */
export function parseContentPack(input: unknown): ContentPack {
  if (!isObj(input) || input.format !== 'mizan-content-pack') {
    throw new ContentPackError('Not a Mizan content pack');
  }
  if (typeof input.version !== 'number' || !Array.isArray(input.items)) {
    throw new ContentPackError('Content pack is missing its version or items');
  }
  const seen = new Set<string>();
  const items: ContentItem[] = [];
  for (const raw of input.items) {
    if (!isContentItem(raw) || seen.has(raw.id)) continue;
    seen.add(raw.id);
    items.push({ ...raw, reviewedAt: raw.reviewedAt ?? null });
  }
  return {
    format: 'mizan-content-pack',
    version: input.version,
    generatedAt: typeof input.generatedAt === 'string' ? input.generatedAt : '',
    sources: Array.isArray(input.sources) ? (input.sources as ContentPack['sources']) : [],
    items,
  };
}
