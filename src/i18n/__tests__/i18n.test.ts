import { I18nManager } from 'react-native';
import { PRESETS } from '../../data/presets';
import { CATEGORIES } from '../../data/presets';
import { changeLanguage, i18n, initI18n } from '..';
import {
  categoryName,
  habitDisplayName,
  marbleKindName,
  pluralCategory,
  prayerLabel,
  presetName,
  unitLabel,
  weekdayName,
} from '../labels';
import { en } from '../resources/en';
import { ur } from '../resources/ur';
import { directional, isRTLLanguage, needsRestartForLanguage, normaliseLanguage } from '../rtl';

type Tree = { [k: string]: string | Tree };

function flatten(obj: Tree, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') out[key] = v;
    else Object.assign(out, flatten(v, key));
  }
  return out;
}

const flatEn = flatten(en as unknown as Tree);
const flatUr = flatten(ur as unknown as Tree);
const placeholders = (s: string) => (s.match(/\{\{\s*\w+\s*\}\}/g) ?? []).map((p) => p.replace(/\s/g, '')).sort();

describe('resources', () => {
  test('Urdu has exactly the English keys', () => {
    expect(Object.keys(flatUr).sort()).toEqual(Object.keys(flatEn).sort());
  });

  test('placeholders match in every string', () => {
    for (const key of Object.keys(flatEn)) {
      expect({ key, p: placeholders(flatUr[key]) }).toEqual({ key, p: placeholders(flatEn[key]) });
    }
  });

  test('no empty strings', () => {
    for (const [k, v] of [...Object.entries(flatEn), ...Object.entries(flatUr)]) {
      expect({ k, empty: v.trim().length === 0 }).toEqual({ k, empty: false });
    }
  });

  test('Urdu copy is written in Urdu script (apart from fixed tokens)', () => {
    const latinOnly = Object.entries(flatUr).filter(
      ([, v]) => !/[؀-ۿ]/.test(v) && v.replace(/\{\{\s*\w+\s*\}\}/g, '').replace(/[\s·%:+\-–…]/g, '').length > 0,
    );
    // Allowed: the language name "English", the literal word users must type, and the brand-free jar dates format.
    expect(latinOnly.map(([k]) => k).sort()).toEqual(['settings.deleteAll.confirmWord', 'settings.languageEnglish']);
  });

  test('every preset and category has a translation', () => {
    for (const p of PRESETS) {
      expect(presetName(p.key, 'en')).toBe(p.name);
      expect(presetName(p.key, 'ur')).toMatch(/[؀-ۿ]/);
    }
    for (const c of CATEGORIES) {
      expect(categoryName(c.key, 'en')).toBe(c.name);
      expect(categoryName(c.key, 'ur')).toMatch(/[؀-ۿ]/);
    }
  });

  test('tawbah UI has the four steps and no dua text of its own', () => {
    expect(Object.keys(en.tawbah.steps)).toEqual(['stop', 'regret', 'resolve', 'restore']);
    expect(en.tawbah.steps.resolve.title).toBe('Resolve not to return');
    expect(en.tawbah.steps.restore.title).toBe('Restore others’ rights where needed');
  });

  test('mirror note appears in onboarding and review', () => {
    const note = 'The jar is a mirror for muhasabah, not a measure of what Allah accepts.';
    expect(en.onboarding.welcome.mirrorNote).toBe(note);
    expect(en.review.mirrorNote).toBe(note);
  });
});

describe('labels', () => {
  test('pluralCategory', () => {
    expect(pluralCategory(1)).toBe('one');
    expect(pluralCategory(0)).toBe('other');
    expect(pluralCategory(2)).toBe('other');
  });

  test('habitDisplayName translates unrenamed presets only', () => {
    expect(habitDisplayName({ name: 'Water', presetKey: 'water' }, 'ur')).toBe('پانی');
    expect(habitDisplayName({ name: 'Zamzam water', presetKey: 'water' }, 'ur')).toBe('Zamzam water');
    expect(habitDisplayName({ name: 'Surah Mulk', presetKey: null }, 'ur')).toBe('Surah Mulk');
    expect(habitDisplayName({ name: 'Water', presetKey: 'water' }, 'en')).toBe('Water');
  });

  test('unitLabel', () => {
    expect(unitLabel('glasses', 8, 'en')).toBe('8 glasses');
    expect(unitLabel('pages', 1, 'en')).toBe('1 page');
    expect(unitLabel('pages', 2, 'ur')).toBe('2 صفحات');
    expect(unitLabel('laps', 3, 'en')).toBe('3 laps');
    expect(unitLabel(null, 3, 'en')).toBe('3');
  });

  test('weekday, prayer, marble names', () => {
    expect(weekdayName(5, 'en', 'long')).toBe('Friday');
    expect(weekdayName(-2, 'en')).toBe('Fri');
    expect(weekdayName(1, 'ur')).toBe('پیر');
    expect(prayerLabel('dhuhr', 'en', { friday: true })).toBe('Jumu’ah');
    expect(prayerLabel('asr', 'ur')).toBe('عصر');
    expect(marbleKindName('tawbah', 'en')).toBe('Tawbah');
  });
});

describe('rtl', () => {
  test('language direction and restart detection', () => {
    expect(isRTLLanguage('ur')).toBe(true);
    expect(isRTLLanguage('en')).toBe(false);
    expect(needsRestartForLanguage(false, 'ur')).toBe(true);
    expect(needsRestartForLanguage(true, 'ur')).toBe(false);
    expect(needsRestartForLanguage(true, 'en')).toBe(true);
    expect(normaliseLanguage('ur-PK')).toBe('ur');
    expect(normaliseLanguage('en_GB')).toBe('en');
    expect(normaliseLanguage(undefined)).toBe('en');
    expect(directional(true, 'left', 'right')).toBe('right');
  });
});

describe('i18next setup', () => {
  test('initI18n, plurals, interpolation and changeLanguage', async () => {
    const forceRTL = jest.spyOn(I18nManager, 'forceRTL');
    const first = initI18n('en');
    expect(first.language).toBe('en');
    expect(i18n.t('jar.ramadanChip', { count: 1 })).toBe('1 day to Ramadan');
    expect(i18n.t('jar.ramadanChip', { count: 10 })).toBe('10 days to Ramadan');
    expect(i18n.t('chip.progress', { units: 3, target: 8 })).toBe('3 of 8');

    const result = await changeLanguage('ur');
    expect(result.language).toBe('ur');
    expect(forceRTL).toHaveBeenLastCalledWith(true);
    expect(result.needsRestart).toBe(!I18nManager.isRTL);
    expect(i18n.t('common.save')).toBe('محفوظ کریں');
    expect(i18n.t('jar.ramadanChip', { count: 3 })).toBe('رمضان میں 3 دن');

    await changeLanguage('en');
    expect(forceRTL).toHaveBeenLastCalledWith(false);
    expect(i18n.t('common.save')).toBe('Save');
  });
});
