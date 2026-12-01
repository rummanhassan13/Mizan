import { PRESETS } from '../../../data/presets';
import type { HabitRecord } from '../../../db/types';
import { buildHabit } from '../../../store/habitFactory';
import {
  canChangeKind,
  canDelete,
  displayNameForForm,
  emptyForm,
  formFromHabit,
  formFromPreset,
  formToInput,
  formToPatch,
  hasErrors,
  isFormDirty,
  NAME_MAX,
  scheduleOf,
  showExcuseToggle,
  softCapAfter,
  storedName,
  toggleWeekday,
  validateHabitForm,
} from '../form';

const preset = (key: string) => PRESETS.find((p) => p.key === key)!;

function habit(overrides: Partial<HabitRecord> = {}): HabitRecord {
  return {
    ...buildHabit(
      { name: 'Read Surah Al-Mulk', categoryKey: 'huquq_allah', kind: 'good' },
      { id: 'h1', today: '2026-12-01', nowIso: '2026-12-01T08:00:00.000Z', existing: [] },
    ),
    ...overrides,
  };
}

describe('validation', () => {
  test('requires a name', () => {
    expect(validateHabitForm(emptyForm()).name).toBe('nameRequired');
    expect(validateHabitForm({ ...emptyForm(), name: '   ' }).name).toBe('nameRequired');
    expect(validateHabitForm({ ...emptyForm(), name: 'x'.repeat(NAME_MAX + 1) }).name).toBe('nameTooLong');
    expect(hasErrors(validateHabitForm({ ...emptyForm(), name: 'Walk' }))).toBe(false);
  });

  test('weekdays need at least one day, only for good habits', () => {
    const f = { ...emptyForm(), name: 'Halaqah', scheduleType: 'weekdays' as const, weekdays: [] };
    expect(validateHabitForm(f).weekdays).toBe('chooseDays');
    expect(validateHabitForm({ ...f, kind: 'bad' }).weekdays).toBeUndefined();
    expect(validateHabitForm({ ...f, weekdays: [5] }).weekdays).toBeUndefined();
  });

  test('target must be at least 1 when counting', () => {
    const f = { ...emptyForm(), name: 'Water', hasTarget: true, targetCount: 0 };
    expect(validateHabitForm(f).target).toBe('targetMin');
    expect(validateHabitForm({ ...f, hasTarget: false }).target).toBeUndefined();
  });

  test('duplicate reminders are flagged with their index', () => {
    const f = {
      ...emptyForm(),
      name: 'Adhkar',
      reminders: [
        { kind: 'prayer' as const, prayer: 'fajr' as const, offsetMin: 10 },
        { kind: 'prayer' as const, prayer: 'fajr' as const, offsetMin: 10 },
      ],
    };
    const e = validateHabitForm(f);
    expect(e.reminders).toBe('duplicateReminder');
    expect(e.duplicateReminderIndexes).toEqual([1]);
  });
});

describe('schedule', () => {
  test('maps the form schedule', () => {
    expect(scheduleOf(emptyForm())).toEqual({ type: 'daily' });
    expect(scheduleOf({ ...emptyForm(), scheduleType: 'weekdays', weekdays: [4, 1, 1] })).toEqual({ type: 'weekdays', days: [1, 4] });
    expect(scheduleOf({ ...emptyForm(), scheduleType: 'weekdays', weekdays: [0, 1, 2, 3, 4, 5, 6] })).toEqual({ type: 'daily' });
    expect(scheduleOf({ ...emptyForm(), scheduleType: 'sunnah', sunnahRule: 'white_days' })).toEqual({ type: 'sunnah', rule: 'white_days' });
    expect(scheduleOf({ ...emptyForm('body', 'bad'), scheduleType: 'sunnah' })).toEqual({ type: 'daily' });
  });

  test('toggleWeekday', () => {
    expect(toggleWeekday([1, 4], 4)).toEqual([1]);
    expect(toggleWeekday([4], 1)).toEqual([1, 4]);
  });
});

describe('presets and names', () => {
  test('form from the salah preset keeps target, per-unit marbles and excuse group', () => {
    const f = formFromPreset(preset('salah'));
    expect(f).toMatchObject({ name: 'Five daily salah', hasTarget: true, targetCount: 5, unit: 'prayers', marblePerUnit: true, excuseGroup: true, presetKey: 'salah' });
    const input = formToInput(f);
    expect(input).toMatchObject({ name: 'Five daily salah', targetCount: 5, unit: 'prayers', marblePerUnit: true, excuseGroup: 'salah_fasting', presetKey: 'salah' });
  });

  test('Urdu preset name is stored as the English source name unless renamed', () => {
    const f = formFromPreset(preset('water'), 'ur');
    expect(f.name).not.toBe('Water');
    expect(storedName(f.name, 'water', 'ur')).toBe('Water');
    expect(storedName('Water, slowly', 'water', 'ur')).toBe('Water, slowly');
    expect(storedName('  My habit ', null, 'en')).toBe('My habit');
  });

  test('display name for unrenamed presets follows the language', () => {
    expect(displayNameForForm('Water', 'water', 'en')).toBe('Water');
    expect(displayNameForForm('Water', 'water', 'ur')).not.toBe('Water');
    expect(displayNameForForm('Zamzam water', 'water', 'ur')).toBe('Zamzam water');
  });
});

describe('to store input', () => {
  test('bad habits drop schedule, target and unit', () => {
    const f = { ...emptyForm('body', 'bad'), name: 'Smoking', hasTarget: true, targetCount: 3, unit: 'cigs', scheduleType: 'weekdays' as const, weekdays: [1] };
    expect(formToInput(f)).toMatchObject({ kind: 'bad', schedule: { type: 'daily' }, targetCount: 1, unit: null, marblePerUnit: false });
  });

  test('no target means target 1 and no unit', () => {
    const input = formToInput({ ...emptyForm(), name: 'Walk', hasTarget: false, targetCount: 8, unit: 'km' });
    expect(input).toMatchObject({ targetCount: 1, unit: null });
  });

  test('excuse group only where the toggle shows', () => {
    expect(showExcuseToggle({ kind: 'good', categoryKey: 'huquq_allah', excuseGroup: false })).toBe(true);
    expect(showExcuseToggle({ kind: 'good', categoryKey: 'body', excuseGroup: false })).toBe(false);
    expect(showExcuseToggle({ kind: 'bad', categoryKey: 'huquq_allah', excuseGroup: false })).toBe(false);
    expect(showExcuseToggle({ kind: 'bad', categoryKey: 'huquq_allah', excuseGroup: true })).toBe(true);
    const f = { ...emptyForm('body'), name: 'Walk', excuseGroup: false };
    expect(formToInput(f).excuseGroup).toBeUndefined();
  });

  test('patch clears excuseGroup explicitly', () => {
    const p = formToPatch({ ...emptyForm(), name: 'Duha', excuseGroup: false });
    expect('excuseGroup' in p).toBe(true);
    expect(p.excuseGroup).toBeUndefined();
  });

  test('reminders are sorted and niyyah trimmed', () => {
    const input = formToInput({
      ...emptyForm(),
      name: 'Quran',
      niyyah: '  To stay close to the Quran  ',
      reminders: [{ kind: 'prayer', prayer: 'isha', offsetMin: 0 }, { kind: 'clock', time: '06:00' }],
    });
    expect(input.niyyah).toBe('To stay close to the Quran');
    expect(input.reminders?.[0]).toEqual({ kind: 'clock', time: '06:00' });
  });
});

describe('editing an existing habit', () => {
  test('round trip leaves the form clean', () => {
    const h = habit({ targetCount: 2, unit: 'pages', reminders: [{ kind: 'clock', time: '07:00' }] });
    const f = formFromHabit(h);
    expect(f.hasTarget).toBe(true);
    expect(isFormDirty(f, formFromHabit(h))).toBe(false);
    expect(isFormDirty(f, { ...f, niyyah: 'For Allah' })).toBe(true);
  });

  test('kind and delete rules follow history', () => {
    expect(canChangeKind(false)).toBe(true);
    expect(canChangeKind(true)).toBe(false);
    expect(canDelete(false)).toBe(true);
    expect(canDelete(true)).toBe(false);
  });

  test('soft cap is a gentle note, never a block', () => {
    expect(softCapAfter(11)).toEqual({ count: 12, over: false });
    expect(softCapAfter(12)).toEqual({ count: 13, over: true });
  });
});
