import {
  dayNumber,
  displayText,
  isVisible,
  pickDailyItem,
  pickMercyItem,
  pickTawbahDuas,
  seededOrder,
  shareText,
  stableHash,
  weekdayOf,
} from '../select';
import type { ContentItem, ContentTag } from '../types';

/** Synthetic items: placeholder strings only, no religious text. */
function item(id: string, tags: ContentTag[], over: Partial<ContentItem> = {}): ContentItem {
  return {
    id,
    type: 'ayah',
    arabic: 'نص',
    english: `english ${id}`,
    urdu: `اردو ${id}`,
    source: 'Test',
    reference: id,
    citation: `Citation ${id}`,
    grading: null,
    arabicSource: 'test',
    translator: { english: 'EN translator', urdu: 'UR translator' },
    licence: 'test',
    sourceUrl: 'https://example.invalid',
    tags,
    textHash: 'x',
    reviewStatus: 'pending',
    reviewedBy: null,
    reviewedAt: null,
    ...over,
  };
}

const ITEMS: ContentItem[] = [
  item('a1', ['huquq_allah', 'mercy', 'after_slip']),
  item('a2', ['huquq_allah']),
  item('a3', ['huquq_allah', 'ramadan']),
  item('i1', ['huquq_ibad']),
  item('i2', ['huquq_ibad', 'after_slip']),
  item('b1', ['body']),
  item('k1', ['ilm']),
  item('f1', ['friday']),
  item('f2', ['friday', 'huquq_allah']),
  item('r1', ['ramadan']),
  item('d1', ['tawbah_dua'], { type: 'dua' }),
  item('bukhari-6306', ['tawbah_dua'], { type: 'dua' }),
];

describe('dates', () => {
  it('counts days from the epoch and knows weekdays', () => {
    expect(dayNumber('1970-01-01')).toBe(0);
    expect(dayNumber('1970-01-02')).toBe(1);
    expect(weekdayOf('2026-12-04')).toBe(5); // a Friday
    expect(weekdayOf('2026-12-06')).toBe(0); // a Sunday
  });
  it('rejects malformed dates', () => {
    expect(() => dayNumber('2026-1-4')).toThrow();
  });
});

describe('visibility', () => {
  it('shows approved always, pending only when allowed, rejected never', () => {
    expect(isVisible(item('x', [], { reviewStatus: 'approved', reviewedBy: 'R' }), false)).toBe(true);
    expect(isVisible(item('x', []), false)).toBe(false);
    expect(isVisible(item('x', []), true)).toBe(true);
    expect(isVisible(item('x', [], { reviewStatus: 'rejected' }), true)).toBe(false);
  });
});

describe('seededOrder and stableHash', () => {
  it('is stable and a permutation', () => {
    expect(stableHash('abc')).toBe(stableHash('abc'));
    expect(stableHash('abc')).not.toBe(stableHash('abd'));
    const order = seededOrder(ITEMS, 'seed');
    expect(order.map((i) => i.id).sort()).toEqual(ITEMS.map((i) => i.id).sort());
    expect(seededOrder(ITEMS, 'seed')).toEqual(order);
  });
});

describe('pickDailyItem', () => {
  it('is deterministic per date', () => {
    const a = pickDailyItem(ITEMS, '2026-12-01', ['huquq_allah', 'ilm']);
    const b = pickDailyItem(ITEMS, '2026-12-01', ['ilm', 'huquq_allah']);
    expect(a).not.toBeNull();
    expect(a?.id).toBe(b?.id);
  });

  it('matches the user categories on non-Friday days', () => {
    const days = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05', '2026-12-06', '2026-12-07'];
    for (const d of days) {
      const pick = pickDailyItem(ITEMS, d, ['huquq_ibad']);
      expect(pick?.tags).toContain('huquq_ibad');
    }
  });

  it('rotates through categories and cycles items without early repeats', () => {
    const seen = new Set<string>();
    // Monday to Thursday only, to stay out of the Friday pool.
    for (const d of ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03']) {
      const pick = pickDailyItem(ITEMS, d, ['huquq_ibad']);
      if (pick) seen.add(pick.id);
    }
    expect(seen).toEqual(new Set(['i1', 'i2']));
  });

  it('uses Friday items on Fridays', () => {
    expect(pickDailyItem(ITEMS, '2026-12-04', ['body'])?.tags).toContain('friday');
  });

  it('uses Ramadan items every other day in Ramadan', () => {
    const picks = ['2027-02-10', '2027-02-11'].map((d) => pickDailyItem(ITEMS, d, ['body'], { ramadan: true }));
    expect(picks.some((p) => p?.tags.includes('ramadan'))).toBe(true);
    expect(picks.some((p) => p?.tags.includes('body'))).toBe(true);
  });

  it('never returns a dua and falls back when no category matches', () => {
    const only = [item('x', ['ilm']), item('d', ['tawbah_dua'], { type: 'dua' })];
    expect(pickDailyItem(only, '2026-12-01', ['body'])?.id).toBe('x');
    expect(pickDailyItem(only, '2026-12-01', [])?.id).toBe('x');
    expect(pickDailyItem([], '2026-12-01', ['body'])).toBeNull();
  });
});

describe('pickMercyItem', () => {
  it('only returns after-slip items, stable per seed', () => {
    for (const seed of ['log-1', 'log-2', 'log-3', 42]) {
      const pick = pickMercyItem(ITEMS, seed);
      expect(pick?.tags).toContain('after_slip');
      expect(pickMercyItem(ITEMS, seed)?.id).toBe(pick?.id);
    }
    expect(pickMercyItem([item('x', ['ilm'])], 's')).toBeNull();
  });
});

describe('pickTawbahDuas', () => {
  it('puts Sayyid al-Istighfar first', () => {
    expect(pickTawbahDuas(ITEMS).map((i) => i.id)).toEqual(['bukhari-6306', 'd1']);
  });
});

describe('displayText and shareText', () => {
  it('uses Urdu when present and falls back to English', () => {
    const it1 = item('x', []);
    expect(displayText(it1, 'ur')).toMatchObject({ translation: 'اردو x', translationLanguage: 'ur', translator: 'UR translator' });
    const noUrdu = item('y', [], { urdu: null, translator: { english: 'EN', urdu: null } });
    expect(displayText(noUrdu, 'ur')).toMatchObject({ translation: 'english y', translationLanguage: 'en' });
  });
  it('builds share text with citation and translator', () => {
    const text = shareText(item('x', [], { grading: 'Sahih' }), 'en');
    expect(text).toContain('Citation x');
    expect(text).toContain('Sahih');
    expect(text).toContain('Translation: EN translator');
  });
  it('labels the translator in the app language', () => {
    const text = shareText(item('x', []), 'ur');
    expect(text).toContain('ترجمہ: UR translator');
    expect(text).not.toContain('Translation:');
  });
  it('keeps the app-language label when Urdu falls back to English', () => {
    const noUrdu = item('y', [], { urdu: null, translator: { english: 'EN', urdu: null } });
    expect(shareText(noUrdu, 'ur')).toContain('ترجمہ: EN');
  });
  it('accepts a label from the caller', () => {
    expect(shareText(item('x', []), 'en', { translationLabel: 'Tr' })).toContain('Tr: EN translator');
  });
});
