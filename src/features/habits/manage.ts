import { toHijri, RAMADAN, SHABAN } from '../../calendar/hijri';
import { PRESETS, type PresetHabit } from '../../data/presets';
import type { HabitRecord } from '../../db/types';
import type { CategoryKey, LocalDate } from '../../engine/types';
import { RESOURCES, unitLabel, weekdayName } from '../../i18n/labels';
import type { AppLanguage } from '../../i18n/rtl';
import { CATEGORY_ORDER } from './form';
import { habitString } from './strings';

/**
 * Pure helpers for the manage-habits list: grouping by category, moving a
 * habit up or down within its category, and the preset picker's items.
 */

export interface HabitGroup {
  categoryKey: CategoryKey;
  habits: HabitRecord[];
}

const bySort = (a: HabitRecord, b: HabitRecord) => a.sort - b.sort || a.createdAt.localeCompare(b.createdAt);

/** Active habits grouped by category (fixed category order, user order within). Empty groups are dropped. */
export function groupActiveHabits(habits: readonly HabitRecord[]): HabitGroup[] {
  const active = habits.filter((h) => h.archivedOn == null).sort(bySort);
  return CATEGORY_ORDER.map((categoryKey) => ({
    categoryKey,
    habits: active.filter((h) => h.categoryKey === categoryKey),
  })).filter((g) => g.habits.length > 0);
}

/** Archived habits, most recently archived first. */
export function archivedHabits(habits: readonly HabitRecord[]): HabitRecord[] {
  return habits
    .filter((h) => h.archivedOn != null)
    .sort((a, b) => (b.archivedOn ?? '').localeCompare(a.archivedOn ?? '') || bySort(a, b));
}

/**
 * Moves a habit one place up (-1) or down (+1) among the active habits of
 * its category, and returns the full id order to pass to `reorderHabits`.
 * Returns null when it can't move (already first/last, unknown or archived).
 */
export function moveHabit(habits: readonly HabitRecord[], id: string, direction: -1 | 1): string[] | null {
  const ordered = [...habits].sort(bySort);
  const habit = ordered.find((h) => h.id === id);
  if (!habit || habit.archivedOn != null) return null;
  const peers = ordered.filter((h) => h.archivedOn == null && h.categoryKey === habit.categoryKey);
  const at = peers.findIndex((h) => h.id === id);
  const target = peers[at + direction];
  if (!target) return null;
  const ids = ordered.map((h) => h.id);
  const i = ids.indexOf(id);
  const j = ids.indexOf(target.id);
  [ids[i], ids[j]] = [ids[j], ids[i]];
  return ids;
}

/** Whether a habit can move up / down within its category. */
export function moveAvailability(habits: readonly HabitRecord[], id: string): { up: boolean; down: boolean } {
  return { up: moveHabit(habits, id, -1) !== null, down: moveHabit(habits, id, 1) !== null };
}

/** Sha'ban or Ramadan (with the user's Hijri offset): the season to highlight Ramadan presets. */
export function isRamadanSeason(today: LocalDate, hijriOffset = 0): boolean {
  const month = toHijri(today, hijriOffset).month;
  return month === SHABAN || month === RAMADAN;
}

/** In Ramadan itself (with the user's Hijri offset). */
export function isRamadan(today: LocalDate, hijriOffset = 0): boolean {
  return toHijri(today, hijriOffset).month === RAMADAN;
}

export interface PresetItem {
  preset: PresetHabit;
  /** An active habit already uses this preset. */
  added: boolean;
}

export interface PresetSection {
  key: 'ramadan' | CategoryKey;
  /** Ramadan presets during Sha'ban and Ramadan. */
  highlighted: boolean;
  items: PresetItem[];
}

/**
 * Preset picker sections: one per category (build habits first, then leave),
 * plus the Ramadan presets, which come first and are highlighted during
 * Sha'ban and Ramadan and sit last otherwise.
 */
export function presetSections(habits: readonly HabitRecord[], ramadanSeason: boolean): PresetSection[] {
  const taken = new Set(habits.filter((h) => h.archivedOn == null && h.presetKey).map((h) => h.presetKey as string));
  const item = (preset: PresetHabit): PresetItem => ({ preset, added: taken.has(preset.key) });
  const categories: PresetSection[] = CATEGORY_ORDER.map((key) => {
    const list = PRESETS.filter((p) => !p.season && p.categoryKey === key);
    return {
      key,
      highlighted: false,
      items: [...list.filter((p) => p.kind === 'good'), ...list.filter((p) => p.kind === 'bad')].map(item),
    };
  });
  const ramadan: PresetSection = {
    key: 'ramadan',
    highlighted: ramadanSeason,
    items: PRESETS.filter((p) => p.season === 'ramadan').map(item),
  };
  return ramadanSeason ? [ramadan, ...categories] : [...categories, ramadan];
}

export function findPreset(key: string | null | undefined): PresetHabit | null {
  if (!key) return null;
  return PRESETS.find((p) => p.key === key) ?? null;
}

const CATEGORY_KEYS = new Set<string>(CATEGORY_ORDER);

/** Reads a category route param, falling back to `fallback`. */
export function categoryParam(value: unknown, fallback: CategoryKey = 'huquq_allah'): CategoryKey {
  const v = Array.isArray(value) ? value[0] : value;
  return typeof v === 'string' && CATEGORY_KEYS.has(v) ? (v as CategoryKey) : fallback;
}

/** Reads a single string route param. */
export function stringParam(value: unknown): string | undefined {
  const v = Array.isArray(value) ? value[0] : value;
  return typeof v === 'string' && v.length > 0 ? v : undefined;
}

/**
 * One-line summary for a habit row: "Every day · 8 glasses",
 * "Mon, Thu", "White days (13th to 15th…)", "In Ramadan" for a seasonal
 * habit. Bad habits show the "leave" label.
 */
export function habitSummary(
  habit: Pick<HabitRecord, 'kind' | 'schedule' | 'targetCount' | 'unit'> & Partial<Pick<HabitRecord, 'season'>>,
  language: AppLanguage,
): string {
  const copy = RESOURCES[language].habitEditor;
  const sep = ' · ';
  if (habit.kind === 'bad') return copy.kindBad;
  const s = habit.schedule;
  let when: string;
  if (habit.season === 'ramadan') when = habitString(language, 'seasonRamadan');
  else if (s.type === 'weekdays') when = s.days.map((d) => weekdayName(d, language, 'short')).join(language === 'ur' ? '، ' : ', ');
  else if (s.type === 'sunnah') when = s.rule === 'mon_thu' ? copy.sunnahMonThu : copy.sunnahWhiteDays;
  else when = copy.scheduleDaily;
  return habit.targetCount > 1 ? `${when}${sep}${unitLabel(habit.unit, habit.targetCount, language)}` : when;
}
