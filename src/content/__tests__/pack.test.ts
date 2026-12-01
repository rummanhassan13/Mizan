import packJson from '../pack.json';
import { isContentItem, parseContentPack } from '../pack';
import {
  configureContent,
  dailyItem,
  getContentConfig,
  getContentPack,
  mercyItem,
  reportIssueLink,
  tawbahDua,
  tawbahDuas,
  visibleContent,
} from '../index';

/**
 * Node's sha256, loaded through process.getBuiltinModule so the test needs no
 * `node:crypto` import (the project has no @types/node) and bypasses Jest's
 * module registry.
 */
interface NodeHash {
  update(data: string): NodeHash;
  digest(encoding: 'hex'): string;
}
type ProcessWithBuiltins = NodeJS.Process & { getBuiltinModule?: (id: string) => unknown };
function createHash(algorithm: 'sha256'): NodeHash {
  const mod = (process as ProcessWithBuiltins).getBuiltinModule?.('node:crypto') as
    | { createHash(algorithm: string): NodeHash }
    | undefined;
  if (!mod) throw new Error('node:crypto is not available in this Node version');
  return mod.createHash(algorithm);
}

const WARNING_WORDS = /\b(hell|fire|punish\w*|torment|doom|chastis\w*|penalt\w*)\b/i;
const items = getContentPack().items;

describe('bundled content pack', () => {
  it('keeps every item: nothing malformed was dropped', () => {
    expect(items.length).toBe((packJson as { items: unknown[] }).items.length);
    expect(items.length).toBeGreaterThanOrEqual(50);
  });

  it('includes the references the plan cites', () => {
    const ids = new Set(items.map((i) => i.id));
    for (const id of ['quran-39-53', 'quran-11-114', 'quran-25-70', 'quran-59-18', 'bukhari-6491', 'muslim-131-01', 'bukhari-6464', 'bukhari-6306']) {
      expect(ids).toContain(id);
    }
  });

  it('has roughly 40 ayat and 20 hadith', () => {
    expect(items.filter((i) => i.type === 'ayah').length).toBeGreaterThanOrEqual(35);
    expect(items.filter((i) => i.type === 'hadith').length).toBeGreaterThanOrEqual(18);
  });

  it('records source, reference, translator and licence on every item', () => {
    for (const i of items) {
      expect(i.citation).toContain(i.type === 'ayah' || i.source === 'Quran' ? 'Quran' : i.source);
      expect(i.translator.english.length).toBeGreaterThan(0);
      expect(i.licence.length).toBeGreaterThan(0);
      if (i.source !== 'Quran') expect(i.grading).toMatch(/sahih|hasan/i);
    }
  });

  it('has a textHash that matches the text, so reviews pin exact wording', () => {
    for (const i of items) {
      const hash = createHash('sha256').update([i.arabic, i.english, i.urdu ?? ''].join('\u0000')).digest('hex');
      expect(i.textHash).toBe(hash);
    }
  });

  it('keeps warnings out of the after-slip pool', () => {
    const afterSlip = items.filter((i) => i.tags.includes('after_slip'));
    expect(afterSlip.length).toBeGreaterThanOrEqual(8);
    for (const i of afterSlip) expect(i.english).not.toMatch(WARNING_WORDS);
  });

  it('keeps reward counts (hasanat numbers) out of the after-slip pool', () => {
    // Plan tone rules: after a slip, mercy only; no hasanat numbers.
    const REWARD_COUNTS = /\b(ten|seven hundred|700)\b[^.]{0,40}\b(times|virtues|good deeds|fold)\b|seven hundred/i;
    for (const i of items.filter((x) => x.tags.includes('after_slip'))) {
      expect([i.id, REWARD_COUNTS.test(i.english)]).toEqual([i.id, false]);
    }
  });

  it('starts every item unreviewed or carries a reviewer name', () => {
    for (const i of items) {
      if (i.reviewStatus === 'approved') expect(i.reviewedBy).toBeTruthy();
      else expect(['pending', 'rejected']).toContain(i.reviewStatus);
    }
  });
});

describe('parseContentPack', () => {
  it('rejects a non-pack and drops malformed or duplicate items', () => {
    expect(() => parseContentPack({ items: [] })).toThrow();
    const good = items[0];
    const parsed = parseContentPack({
      format: 'mizan-content-pack',
      version: 2,
      items: [good, { ...good }, { ...good, id: 'broken', arabic: '' }, { ...good, id: 'approved-no-reviewer', reviewStatus: 'approved' }],
    });
    expect(parsed.items.map((i) => i.id)).toEqual([good.id]);
    expect(isContentItem({ ...good, type: 'poem' })).toBe(false);
  });
});

describe('review guard', () => {
  const original = getContentConfig();
  afterEach(() => configureContent(original));

  it('hides unreviewed items when allowUnreviewed is false', () => {
    configureContent({ allowUnreviewed: false });
    const approvedCount = items.filter((i) => i.reviewStatus === 'approved').length;
    expect(visibleContent().length).toBe(approvedCount);
    if (approvedCount === 0) {
      expect(dailyItem('2026-12-01', ['huquq_allah'])).toBeNull();
      expect(mercyItem('log-1')).toBeNull();
      expect(tawbahDua()).toBeNull();
    }
  });

  it('shows pending items when allowUnreviewed is true', () => {
    configureContent({ allowUnreviewed: true });
    expect(dailyItem('2026-12-01', ['huquq_allah'])).not.toBeNull();
    expect(mercyItem('log-1')?.tags).toContain('after_slip');
    expect(tawbahDua()?.id).toBe('bukhari-6306');
    expect(tawbahDuas().length).toBeGreaterThanOrEqual(2);
  });

  it('covers every category for daily cards', () => {
    configureContent({ allowUnreviewed: true });
    for (const c of ['huquq_allah', 'huquq_ibad', 'body', 'ilm'] as const) {
      expect(dailyItem('2026-12-01', [c])?.tags).toContain(c);
    }
  });
});

describe('reportIssueLink', () => {
  const original = getContentConfig();
  afterEach(() => configureContent(original));

  it('links to the issue page with only the item id and pack version', () => {
    const link = reportIssueLink('quran-39-53');
    expect(link.startsWith('https://github.com/')).toBe(true);
    expect(decodeURIComponent(link)).toContain('quran-39-53');
  });

  it('uses mailto when an address is configured', () => {
    configureContent({ reportEmail: 'content@example.org' });
    expect(reportIssueLink('bukhari-6491')).toMatch(/^mailto:content@example\.org\?subject=/);
  });

  it('refuses arbitrary text in place of an id', () => {
    expect(() => reportIssueLink('my name is ...')).toThrow();
  });
});
