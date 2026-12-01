import { placeFromCity } from '../../../location/place';
import { cityById } from '../../../location/search';
import { CITIES } from '../../../location/cities';
import {
  canContinue,
  completionInput,
  draftReducer,
  earlySettingsPatch,
  formatOffset,
  hijriPreview,
  initialDraft,
  isSuggestedMethod,
  type DraftAction,
  type OnboardingDraft,
} from '../draft';

const city = (id: string) => {
  const c = cityById(id) ?? CITIES.find((x) => x.id.startsWith(id.split('-')[0]));
  if (!c) throw new Error(`no city ${id}`);
  return c;
};

const run = (d: OnboardingDraft, ...actions: DraftAction[]) => actions.reduce(draftReducer, d);

test('starts with gentle defaults', () => {
  const d = initialDraft();
  expect(d).toMatchObject({
    name: '',
    language: 'en',
    place: null,
    calcMethod: 'MuslimWorldLeague',
    asrMethod: 'standard',
    monthMode: 'gregorian',
    hijriOffset: 0,
  });
  expect(d.presetKeys).toEqual(['salah', 'quran', 'adhkar_morning', 'kindness', 'water']);
});

test('seeds from saved settings (kept across an RTL restart)', () => {
  const d = initialDraft({ settings: { name: 'Aisha', language: 'ur', hijriOffset: 5 } });
  expect(d).toMatchObject({ name: 'Aisha', language: 'ur', hijriOffset: 2 });
});

test('a place sets the country defaults until the user picks', () => {
  const karachi = placeFromCity(city('karachi-pk'));
  let d = run(initialDraft(), { type: 'setPlace', place: karachi });
  expect(d.calcMethod).toBe('Karachi');
  expect(d.asrMethod).toBe('hanafi');
  expect(isSuggestedMethod(d)).toBe(true);

  d = run(d, { type: 'setMethod', method: 'MuslimWorldLeague' }, { type: 'setAsr', asr: 'standard' });
  const london = placeFromCity(city('london-gb'));
  d = run(d, { type: 'setPlace', place: london });
  expect(d.calcMethod).toBe('MuslimWorldLeague');
  expect(d.asrMethod).toBe('standard');
  expect(isSuggestedMethod(d)).toBe(false);
});

test('offset is clamped and formatted', () => {
  const d = run(initialDraft(), { type: 'setHijriOffset', offset: 7 });
  expect(d.hijriOffset).toBe(2);
  expect(formatOffset(2)).toBe('+2');
  expect(formatOffset(-1)).toBe('−1');
  expect(formatOffset(0)).toBe('0');
  expect(hijriPreview('2026-12-01', 0, 'en')).toMatch(/1448$/);
  expect(hijriPreview('2026-12-01', 1, 'en')).not.toBe(hijriPreview('2026-12-01', 0, 'en'));
});

test('habits step needs at least one habit; others never block', () => {
  let d = run(initialDraft(), { type: 'setPresets', keys: [] });
  expect(canContinue(d, 'habits')).toBe(false);
  expect(canContinue(d, 'location')).toBe(true);
  d = run(d, { type: 'togglePreset', key: 'water' });
  expect(canContinue(d, 'habits')).toBe(true);
});

test('completion input carries settings and ordered presets', () => {
  const karachi = placeFromCity(city('karachi-pk'));
  const d = run(
    initialDraft(),
    { type: 'setName', name: '  Yusuf ' },
    { type: 'setLanguage', language: 'ur' },
    { type: 'setPlace', place: karachi },
    { type: 'setMonthMode', mode: 'hijri' },
    { type: 'setHijriOffset', offset: -1 },
    { type: 'setPresets', keys: ['water', 'salah', 'nope', 'water'] },
  );
  const input = completionInput(d);
  expect(input.presetKeys).toEqual(['salah', 'water']);
  expect(input.settings).toMatchObject({
    name: 'Yusuf',
    language: 'ur',
    monthMode: 'hijri',
    hijriOffset: -1,
    calcMethod: 'Karachi',
    asrMethod: 'hanafi',
    countryCode: 'PK',
    city: 'Karachi',
  });
  expect(typeof input.settings.lat).toBe('number');
  expect(earlySettingsPatch(d)).toEqual({ name: 'Yusuf', language: 'ur' });
});

test('no place leaves location settings untouched', () => {
  const input = completionInput(initialDraft());
  expect(input.settings.lat).toBeUndefined();
  expect(input.settings.countryCode).toBeUndefined();
});
