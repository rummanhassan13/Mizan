import type { HabitRecord } from '../../../db/types';
import type { CategoryKey } from '../../../engine/types';
import {
  archivedHabits,
  categoryParam,
  groupActiveHabits,
  habitSummary,
  isRamadan,
  isRamadanSeason,
  moveAvailability,
  moveHabit,
  presetSections,
  stringParam,
} from '../manage';
import { fromHijri } from '../../../calendar/hijri';

let n = 0;
function h(id: string, categoryKey: CategoryKey, extra: Partial<HabitRecord> = {}): HabitRecord {
  n += 1;
  return {
    id,
    name: id,
    niyyah: '',
    categoryKey,
    kind: 'good',
    schedule: { type: 'daily' },
    targetCount: 1,
    marblePerUnit: false,
    unit: null,
    reminders: [],
    shade: 0,
    isPreset: false,
    presetKey: null,
    createdOn: '2026-12-01',
    archivedOn: null,
    sort: n,
    createdAt: `2026-12-01T00:00:${String(n).padStart(2, '0')}.000Z`,
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...extra,
  };
}

const habits = [
  h('water', 'body', { sort: 0 }),
  h('salah', 'huquq_allah', { sort: 1 }),
  h('quran', 'huquq_allah', { sort: 2 }),
  h('old', 'huquq_allah', { sort: 3, archivedOn: '2026-11-20' }),
  h('adhkar', 'huquq_allah', { sort: 4 }),
  h('walk', 'body', { sort: 5 }),
];

test('groups active habits in category order', () => {
  const groups = groupActiveHabits(habits);
  expect(groups.map((g) => g.categoryKey)).toEqual(['huquq_allah', 'body']);
  expect(groups[0].habits.map((x) => x.id)).toEqual(['salah', 'quran', 'adhkar']);
  expect(archivedHabits(habits).map((x) => x.id)).toEqual(['old']);
});

test('moves within the category, skipping archived and other categories', () => {
  expect(moveHabit(habits, 'adhkar', -1)).toEqual(['water', 'salah', 'adhkar', 'old', 'quran', 'walk']);
  expect(moveHabit(habits, 'salah', -1)).toBeNull();
  expect(moveHabit(habits, 'walk', 1)).toBeNull();
  expect(moveHabit(habits, 'water', 1)).toEqual(['walk', 'salah', 'quran', 'old', 'adhkar', 'water']);
  expect(moveHabit(habits, 'old', 1)).toBeNull();
  expect(moveHabit(habits, 'missing', 1)).toBeNull();
  expect(moveAvailability(habits, 'quran')).toEqual({ up: true, down: true });
});

test('Ramadan season is Sha\'ban and Ramadan', () => {
  const shaban = fromHijri({ year: 1448, month: 8, day: 10 });
  const ramadan = fromHijri({ year: 1448, month: 9, day: 2 });
  const rajab = fromHijri({ year: 1448, month: 7, day: 10 });
  expect(isRamadanSeason(shaban)).toBe(true);
  expect(isRamadanSeason(ramadan)).toBe(true);
  expect(isRamadanSeason(rajab)).toBe(false);
  expect(isRamadan(ramadan)).toBe(true);
  expect(isRamadan(shaban)).toBe(false);
});

test('preset sections mark added presets and place Ramadan by season', () => {
  const withPreset = [...habits, h('s', 'huquq_allah', { presetKey: 'salah' }), h('w', 'body', { presetKey: 'water', archivedOn: '2026-11-01' })];
  const off = presetSections(withPreset, false);
  expect(off[off.length - 1]).toMatchObject({ key: 'ramadan', highlighted: false });
  const allah = off.find((s) => s.key === 'huquq_allah')!;
  expect(allah.items.find((i) => i.preset.key === 'salah')!.added).toBe(true);
  // build habits come before habits to leave
  expect(allah.items[allah.items.length - 1].preset.kind).toBe('bad');
  const body = off.find((s) => s.key === 'body')!;
  expect(body.items.find((i) => i.preset.key === 'water')!.added).toBe(false);
  const on = presetSections(withPreset, true);
  expect(on[0]).toMatchObject({ key: 'ramadan', highlighted: true });
  expect(on[0].items.map((i) => i.preset.key)).toEqual(['ramadan_fast', 'taraweeh', 'daily_juz']);
});

test('route params', () => {
  expect(categoryParam('ilm')).toBe('ilm');
  expect(categoryParam(['body'])).toBe('body');
  expect(categoryParam('nope')).toBe('huquq_allah');
  expect(stringParam(['a'])).toBe('a');
  expect(stringParam('')).toBeUndefined();
});

test('habit summary', () => {
  expect(habitSummary({ kind: 'good', schedule: { type: 'daily' }, targetCount: 8, unit: 'glasses' }, 'en')).toBe('Every day · 8 glasses');
  expect(habitSummary({ kind: 'good', schedule: { type: 'weekdays', days: [1, 4] }, targetCount: 1, unit: null }, 'en')).toBe('Mon, Thu');
  expect(habitSummary({ kind: 'good', schedule: { type: 'sunnah', rule: 'mon_thu' }, targetCount: 1, unit: null }, 'en')).toBe('Mondays and Thursdays');
  expect(habitSummary({ kind: 'bad', schedule: { type: 'daily' }, targetCount: 1, unit: null }, 'en')).toBe('Leave');
  expect(habitSummary({ kind: 'good', schedule: { type: 'daily' }, targetCount: 3, unit: 'laps' }, 'en')).toBe('Every day · 3 laps');
});

test('habitSummary shows a Ramadan habit as "In Ramadan", not "Every day"', () => {
  const taraweeh = { kind: 'good' as const, schedule: { type: 'daily' as const }, targetCount: 1, unit: null, season: 'ramadan' as const };
  expect(habitSummary(taraweeh, 'en')).toBe('In Ramadan');
  expect(habitSummary({ ...taraweeh, targetCount: 2, unit: 'juz' }, 'en')).toBe('In Ramadan · 2 juz');
  expect(habitSummary(taraweeh, 'ur')).toBe('رمضان میں');
  expect(habitSummary({ ...taraweeh, season: null }, 'en')).toBe('Every day');
});
