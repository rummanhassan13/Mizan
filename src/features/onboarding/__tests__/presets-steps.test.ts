import type { HabitRecord } from '../../../db/types';
import {
  DEFAULT_PRESET_KEYS,
  defaultPresetSelection,
  onboardingPresetSections,
  orderPresetKeys,
  selectionCount,
  togglePresetKey,
} from '../presets';
import { finaleChips } from '../finale';
import { nextStep, previousStep, STEP_ROUTES, STEP_TOTAL, stepNumber, stepProgress } from '../steps';
import { ONBOARDING_STRING_TABLES, onboardingString } from '../strings';

test('defaults are the five gentle starters', () => {
  expect(new Set(defaultPresetSelection())).toEqual(new Set(DEFAULT_PRESET_KEYS));
  expect(defaultPresetSelection({ inRamadan: true })).toContain('ramadan_fast');
});

test('toggle and order', () => {
  expect(togglePresetKey(['water'], 'salah')).toEqual(['salah', 'water']);
  expect(togglePresetKey(['salah', 'water'], 'salah')).toEqual(['water']);
  expect(orderPresetKeys(['taraweeh', 'salah', 'x'])).toEqual(['salah', 'taraweeh']);
});

test('sections offer Ramadan presets, first and highlighted in season', () => {
  expect(onboardingPresetSections(true)[0]).toMatchObject({ key: 'ramadan', highlighted: true });
  const off = onboardingPresetSections(false);
  expect(off[off.length - 1].key).toBe('ramadan');
  expect(off.every((s) => s.items.every((i) => !i.added))).toBe(true);
});

test('selection count and soft cap (never blocks)', () => {
  expect(selectionCount(['salah', 'water'])).toEqual({ active: 2, over: false, cap: 12 });
  const thirteen = ['salah', 'quran', 'adhkar_morning', 'adhkar_evening', 'tahajjud', 'duha', 'sunnah_fasts', 'parents', 'sadaqah', 'kindness', 'family_ties', 'help_home', 'water'];
  expect(selectionCount(thirteen).over).toBe(true);
  const existing = [{ presetKey: 'salah', archivedOn: null } as HabitRecord, { presetKey: null, archivedOn: null } as HabitRecord];
  expect(selectionCount(['salah', 'water'], existing).active).toBe(3);
});

test('steps', () => {
  expect(STEP_TOTAL).toBe(4);
  expect(stepNumber('welcome')).toBe(1);
  expect(stepNumber('reminders')).toBe(4);
  expect(nextStep('welcome')).toBe('location');
  expect(nextStep('reminders')).toBeNull();
  expect(previousStep('welcome')).toBeNull();
  expect(previousStep('habits')).toBe('location');
  expect(STEP_ROUTES.habits).toBe('/onboarding/habits');
  expect(stepProgress('location')).toBe(0.5);
});

test('onboarding strings exist in both languages with matching placeholders', () => {
  const vars = (s: string) => (s.match(/\{\{\s*\w+\s*\}\}/g) ?? []).sort();
  expect(Object.keys(ONBOARDING_STRING_TABLES.ur).sort()).toEqual(Object.keys(ONBOARDING_STRING_TABLES.en).sort());
  for (const [k, v] of Object.entries(ONBOARDING_STRING_TABLES.en)) {
    expect([k, vars((ONBOARDING_STRING_TABLES.ur as Record<string, string>)[k])]).toEqual([k, vars(v)]);
  }
  expect(onboardingString('en', 'methodFor', { country: 'Pakistan' })).toBe('Suggested for Pakistan');
});

describe('finale chips', () => {
  const chip = (id: string, kind: 'good' | 'bad', scheduled: boolean, excused = false) => ({ id, habit: { kind }, scheduled, excused });

  test('every habit that can log today is offered, due ones first', () => {
    const chips = [chip('fast', 'good', false), chip('smoking', 'bad', true), chip('salah', 'good', true), chip('paused', 'good', true, true)];
    expect(finaleChips(chips).map((c) => c.id)).toEqual(['smoking', 'salah', 'fast']);
  });

  test('nothing to offer when every habit is paused', () => {
    expect(finaleChips([chip('a', 'good', true, true)])).toEqual([]);
  });
});
