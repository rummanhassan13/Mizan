import type { Marble, MarbleKind } from '../../../engine/types';
import {
  calmLineKey,
  categoryBars,
  effortCount,
  fillPercent,
  localDateOf,
  openSlipLogIds,
  reviewKeyParam,
  reviewNumbers,
  slipNote,
} from '../review';
import { goldLine, SHELF_STRINGS, shelfString, slipLine } from '../strings';

const kinds = (p: Partial<Record<MarbleKind, number>>): Record<MarbleKind, number> => ({
  good: 0,
  intended: 0,
  resisted: 0,
  slipped: 0,
  tawbah: 0,
  gold: 0,
  moon: 0,
  ...p,
});

const marble = (id: string, kind: MarbleKind, logId?: string): Marble => ({
  id,
  kind,
  habitId: 'h',
  categoryKey: 'huquq_allah',
  shade: 0,
  date: '2026-12-01',
  logId,
  size: 0.01,
  at: '2026-12-01T10:00:00.000Z',
});

describe('reviewKeyParam', () => {
  test('accepts a period key, first of an array', () => {
    expect(reviewKeyParam('2026-12')).toBe('2026-12');
    expect(reviewKeyParam(['1448-07', 'x'])).toBe('1448-07');
  });
  test('rejects missing or malformed keys', () => {
    expect(reviewKeyParam(undefined)).toBeNull();
    expect(reviewKeyParam('2026-13')).toBeNull();
    expect(reviewKeyParam('../etc')).toBeNull();
  });
});

describe('categoryBars', () => {
  test('fixed category order, empty categories left out, ratios against the largest', () => {
    const bars = categoryBars({ huquq_allah: 10, huquq_ibad: 0, body: 5, ilm: 2 });
    expect(bars.map((b) => b.key)).toEqual(['huquq_allah', 'body', 'ilm']);
    expect(bars[0].ratio).toBe(1);
    expect(bars[1].ratio).toBe(0.5);
  });
  test('no marbles, no bars', () => {
    expect(categoryBars({ huquq_allah: 0, huquq_ibad: 0, body: 0, ilm: 0 })).toEqual([]);
  });
});

describe('slips', () => {
  test('counts slips and pearls together, privately', () => {
    expect(slipNote(kinds({ slipped: 1, tawbah: 3 }))).toEqual({ total: 4, pearls: 3, open: 1 });
    expect(slipNote(kinds({ good: 5 }))).toBeNull();
  });

  test('mercy-first wording for every case', () => {
    expect(slipLine({ total: 4, pearls: 3, open: 1 }, 'en')).toBe('4 slips, 3 turned to pearls through tawbah.');
    expect(slipLine({ total: 2, pearls: 2, open: 0 }, 'en')).toBe('2 slips, all turned to pearls through tawbah.');
    expect(slipLine({ total: 2, pearls: 0, open: 2 }, 'en')).toBe('2 slips. Tawbah is open whenever you are ready.');
    expect(slipLine({ total: 3, pearls: 1, open: 2 }, 'en')).toBe('3 slips, 1 turned to a pearl through tawbah.');
    expect(slipLine({ total: 1, pearls: 1, open: 0 }, 'en')).toBe('1 slip, turned to a pearl through tawbah.');
    expect(slipLine({ total: 1, pearls: 0, open: 1 }, 'en')).toBe('1 slip. Tawbah is open whenever you are ready.');
    expect(slipLine({ total: 4, pearls: 3, open: 1 }, 'ur')).toContain('4');
  });

  test('open slip log ids come from un-repented slipped marbles only', () => {
    const ms = [marble('a', 'slipped', 'l1'), marble('b', 'tawbah', 'l2'), marble('c', 'good'), marble('d', 'slipped', 'l3')];
    expect(openSlipLogIds(ms)).toEqual(['l1', 'l3']);
  });
});

describe('numbers', () => {
  test('fill percent is whole and capped at 100', () => {
    expect(fillPercent(0.456)).toBe(46);
    expect(fillPercent(1.2)).toBe(100);
    expect(fillPercent(-1)).toBe(0);
    expect(fillPercent(Number.NaN)).toBe(0);
  });

  test('effort excludes only un-repented slips', () => {
    expect(effortCount(kinds({ good: 3, slipped: 2, tawbah: 1, gold: 1, resisted: 2 }))).toBe(7);
  });

  test('calm line never scolds and fits the month', () => {
    expect(calmLineKey({ fill: 0, effortMarbles: 0, resisted: 0 })).toBe('calmQuiet');
    expect(calmLineKey({ fill: 0.9, effortMarbles: 80, resisted: 2 })).toBe('calmFull');
    expect(calmLineKey({ fill: 0.5, effortMarbles: 40, resisted: 3 })).toBe('calmSteady');
    expect(calmLineKey({ fill: 0.2, effortMarbles: 12, resisted: 8 })).toBe('calmHeld');
    expect(calmLineKey({ fill: 0.1, effortMarbles: 6, resisted: 0 })).toBe('calmSteps');
  });

  test('reviewNumbers gathers everything from the summary', () => {
    const n = reviewNumbers({
      byCategory: { huquq_allah: 4, huquq_ibad: 1, body: 0, ilm: 0 },
      byKind: kinds({ good: 3, gold: 1, slipped: 1, tawbah: 1, resisted: 0 }),
      resisted: 0,
      tawbah: 1,
      fill: 0.33,
    });
    expect(n).toMatchObject({ resisted: 0, tawbah: 1, gold: 1, percent: 33, calm: 'calmSteps' });
    expect(n.slips).toEqual({ total: 2, pearls: 1, open: 1 });
    expect(n.bars.map((b) => b.key)).toEqual(['huquq_allah', 'huquq_ibad']);
  });

  test('localDateOf reads an ISO time in local time', () => {
    expect(localDateOf('2026-12-31T12:00:00')).toBe('2026-12-31');
    expect(localDateOf('nope')).toBeNull();
  });
});

describe('strings', () => {
  test('Urdu has every key with the same placeholders', () => {
    const keys = Object.keys(SHELF_STRINGS.en).sort();
    expect(Object.keys(SHELF_STRINGS.ur).sort()).toEqual(keys);
    const ph = (s: string) => (s.match(/\{\{\w+\}\}/g) ?? []).sort();
    for (const k of keys as (keyof typeof SHELF_STRINGS.en)[]) {
      expect(ph(SHELF_STRINGS.ur[k])).toEqual(ph(SHELF_STRINGS.en[k]));
    }
  });

  test('fills placeholders and pluralises gold', () => {
    expect(shelfString('emptyNicheMonth', 'en', { month: 'March' })).toBe('March, empty niche');
    expect(goldLine(1, 'en')).toBe('1 gold marble');
    expect(goldLine(3, 'en')).toBe('3 gold marbles');
  });

  test('copy stays gentle: no guilt words, no hasanat, no acceptance claims', () => {
    const all = [...Object.values(SHELF_STRINGS.en)].join(' ').toLowerCase();
    for (const w of ['punish', 'hasanat', 'accepted', 'failed', 'missed', 'sin', 'streak lost', 'warning']) {
      expect(all).not.toMatch(new RegExp(`\\b${w}\\b`));
    }
  });
});
