import { PRESETS, type PresetHabit } from '../../data/presets';
import type { HabitPatch, HabitRecord, HabitReminder } from '../../db/types';
import type { CategoryKey, HabitKind, Schedule } from '../../engine/types';
import { presetName } from '../../i18n/labels';
import type { AppLanguage } from '../../i18n/rtl';
import type { NewHabitInput } from '../../store/types';
import { duplicateReminderIndexes, sortReminders } from './reminders';
import { CATEGORY_ORDER } from '../common';

/**
 * The habit editor's form state and its pure rules: building it from a habit
 * or preset, validating it, and turning it into store input. New and edit
 * screens share all of this.
 */

export const NAME_MAX = 60;
export const NIYYAH_MAX = 200;
export const UNIT_MAX = 20;
export const TARGET_MIN = 1;
export const TARGET_MAX = 999;

export type ScheduleType = Schedule['type'];
export type SunnahRule = Extract<Schedule, { type: 'sunnah' }>['rule'];

export interface HabitForm {
  name: string;
  categoryKey: CategoryKey;
  kind: HabitKind;
  niyyah: string;
  scheduleType: ScheduleType;
  /** 0 = Sunday … 6 = Saturday; used when scheduleType is 'weekdays'. */
  weekdays: number[];
  sunnahRule: SunnahRule;
  hasTarget: boolean;
  targetCount: number;
  unit: string;
  /** Carried from presets (salah); not edited directly. */
  marblePerUnit: boolean;
  reminders: HabitReminder[];
  /** Pause with a salah/fasting excused period. */
  excuseGroup: boolean;
  presetKey: string | null;
}

export type FormErrorCode = 'nameRequired' | 'nameTooLong' | 'chooseDays' | 'targetMin' | 'duplicateReminder';

export interface FormErrors {
  name?: 'nameRequired' | 'nameTooLong';
  weekdays?: 'chooseDays';
  target?: 'targetMin';
  reminders?: 'duplicateReminder';
  /** Indexes of reminders that repeat an earlier one. */
  duplicateReminderIndexes?: number[];
}

export { CATEGORY_ORDER };

export function emptyForm(categoryKey: CategoryKey = 'huquq_allah', kind: HabitKind = 'good'): HabitForm {
  return {
    name: '',
    categoryKey,
    kind,
    niyyah: '',
    scheduleType: 'daily',
    weekdays: [],
    sunnahRule: 'mon_thu',
    hasTarget: false,
    targetCount: 1,
    unit: '',
    marblePerUnit: false,
    reminders: [],
    excuseGroup: false,
    presetKey: null,
  };
}

function scheduleFields(schedule: Schedule): Pick<HabitForm, 'scheduleType' | 'weekdays' | 'sunnahRule'> {
  if (schedule.type === 'weekdays') return { scheduleType: 'weekdays', weekdays: [...schedule.days], sunnahRule: 'mon_thu' };
  if (schedule.type === 'sunnah') return { scheduleType: 'sunnah', weekdays: [], sunnahRule: schedule.rule };
  return { scheduleType: 'daily', weekdays: [], sunnahRule: 'mon_thu' };
}

/**
 * The name to show in the name field. An unrenamed preset shows in the UI
 * language; everything else exactly as stored.
 */
export function displayNameForForm(name: string, presetKey: string | null, language: AppLanguage): string {
  if (!presetKey) return name;
  const preset = PRESETS.find((p) => p.key === presetKey);
  if (!preset || preset.name !== name) return name;
  return presetName(presetKey, language) ?? name;
}

/**
 * The name to store. When the user kept a preset's translated name, store
 * the English source name so the habit keeps following the UI language.
 */
export function storedName(formName: string, presetKey: string | null, language: AppLanguage): string {
  const trimmed = formName.trim();
  if (!presetKey) return trimmed;
  const preset = PRESETS.find((p) => p.key === presetKey);
  if (!preset) return trimmed;
  const translated = presetName(presetKey, language);
  if (trimmed === translated || trimmed === presetName(presetKey, 'en')) return preset.name;
  return trimmed;
}

export function formFromHabit(h: HabitRecord, language: AppLanguage = 'en'): HabitForm {
  return {
    name: displayNameForForm(h.name, h.presetKey, language),
    categoryKey: h.categoryKey,
    kind: h.kind,
    niyyah: h.niyyah ?? '',
    ...scheduleFields(h.schedule),
    hasTarget: h.kind === 'good' && h.targetCount > 1,
    targetCount: Math.max(1, h.targetCount),
    unit: h.unit ?? '',
    marblePerUnit: h.marblePerUnit,
    reminders: [...h.reminders],
    excuseGroup: h.excuseGroup === 'salah_fasting',
    presetKey: h.presetKey,
  };
}

export function formFromPreset(p: PresetHabit, language: AppLanguage = 'en'): HabitForm {
  const target = p.targetCount ?? 1;
  return {
    ...emptyForm(p.categoryKey, p.kind),
    name: presetName(p.key, language) ?? p.name,
    ...scheduleFields(p.schedule),
    hasTarget: p.kind === 'good' && target > 1,
    targetCount: target,
    unit: p.unit ?? '',
    marblePerUnit: Boolean(p.marblePerUnit),
    excuseGroup: p.excuseGroup === 'salah_fasting',
    presetKey: p.key,
  };
}

/** The schedule the form describes (bad habits are always daily). */
export function scheduleOf(form: HabitForm): Schedule {
  if (form.kind === 'bad') return { type: 'daily' };
  if (form.scheduleType === 'weekdays') {
    const days = [...new Set(form.weekdays)].filter((d) => d >= 0 && d <= 6).sort((a, b) => a - b);
    return days.length === 7 ? { type: 'daily' } : { type: 'weekdays', days };
  }
  if (form.scheduleType === 'sunnah') return { type: 'sunnah', rule: form.sunnahRule };
  return { type: 'daily' };
}

/**
 * Whether to offer "Pause with salah and fasting". Relevant for good habits
 * in Huquq Allah (salah, fasting, night prayers) and for any habit that already has it.
 */
export function showExcuseToggle(form: Pick<HabitForm, 'kind' | 'categoryKey' | 'excuseGroup'>): boolean {
  if (form.excuseGroup) return true;
  return form.kind === 'good' && form.categoryKey === 'huquq_allah';
}

/** Schedule, target and unit only apply to habits being built. */
export function showBuildOptions(form: Pick<HabitForm, 'kind'>): boolean {
  return form.kind === 'good';
}

export function toggleWeekday(days: readonly number[], day: number): number[] {
  return days.includes(day) ? days.filter((d) => d !== day) : [...days, day].sort((a, b) => a - b);
}

export function validateHabitForm(form: HabitForm): FormErrors {
  const errors: FormErrors = {};
  const name = form.name.trim();
  if (!name) errors.name = 'nameRequired';
  else if (name.length > NAME_MAX) errors.name = 'nameTooLong';
  if (form.kind === 'good' && form.scheduleType === 'weekdays' && form.weekdays.length === 0) {
    errors.weekdays = 'chooseDays';
  }
  if (form.kind === 'good' && form.hasTarget && !(Number.isFinite(form.targetCount) && form.targetCount >= TARGET_MIN)) {
    errors.target = 'targetMin';
  }
  const dupes = duplicateReminderIndexes(form.reminders);
  if (dupes.length) {
    errors.reminders = 'duplicateReminder';
    errors.duplicateReminderIndexes = dupes;
  }
  return errors;
}

export function hasErrors(errors: FormErrors): boolean {
  return Boolean(errors.name || errors.weekdays || errors.target || errors.reminders);
}

function targetFields(form: HabitForm): { targetCount: number; unit: string | null; marblePerUnit: boolean } {
  if (form.kind === 'bad' || !form.hasTarget) return { targetCount: 1, unit: null, marblePerUnit: false };
  const targetCount = Math.min(TARGET_MAX, Math.max(TARGET_MIN, Math.round(form.targetCount)));
  return {
    targetCount,
    unit: form.unit.trim().slice(0, UNIT_MAX) || null,
    marblePerUnit: form.marblePerUnit,
  };
}

/** Store input for a new habit. Call only when the form validates. */
export function formToInput(form: HabitForm, language: AppLanguage = 'en'): NewHabitInput {
  const input: NewHabitInput = {
    name: storedName(form.name, form.presetKey, language),
    categoryKey: form.categoryKey,
    kind: form.kind,
    niyyah: form.niyyah.trim().slice(0, NIYYAH_MAX),
    schedule: scheduleOf(form),
    ...targetFields(form),
    reminders: sortReminders(form.reminders),
    presetKey: form.presetKey,
  };
  if (form.excuseGroup && showExcuseToggle(form)) input.excuseGroup = 'salah_fasting';
  return input;
}

/**
 * Store patch for an existing habit. `excuseGroup: undefined` is sent
 * explicitly so turning the toggle off clears it.
 */
export function formToPatch(form: HabitForm, language: AppLanguage = 'en'): HabitPatch {
  const input = formToInput(form, language);
  return {
    name: input.name,
    categoryKey: input.categoryKey,
    kind: input.kind,
    niyyah: input.niyyah,
    schedule: input.schedule,
    targetCount: input.targetCount,
    unit: input.unit ?? null,
    marblePerUnit: input.marblePerUnit,
    reminders: input.reminders,
    excuseGroup: input.excuseGroup,
  };
}

/** True when the two forms would save differently. */
export function isFormDirty(a: HabitForm, b: HabitForm, language: AppLanguage = 'en'): boolean {
  return JSON.stringify(formToInput(a, language)) !== JSON.stringify(formToInput(b, language));
}

/**
 * Whether the kind (build/leave) may change. A habit with logs keeps its
 * kind; the store would throw HabitValidationError otherwise.
 */
export function canChangeKind(hasLogs: boolean): boolean {
  return !hasLogs;
}

/** A habit with nothing logged may be deleted; anything with history is archived instead. */
export function canDelete(hasLogs: boolean): boolean {
  return !hasLogs;
}

/** Count after adding `adding` more habits, and whether that crosses the gentle soft cap. */
export function softCapAfter(activeCount: number, adding = 1, cap = 12): { count: number; over: boolean } {
  const count = activeCount + adding;
  return { count, over: count > cap };
}
