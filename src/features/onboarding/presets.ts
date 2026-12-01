import { ACTIVE_HABIT_SOFT_CAP, PRESETS } from '../../data/presets';
import type { HabitRecord } from '../../db/types';
import { presetSections, type PresetSection } from '../habits/manage';

/**
 * Preset choices for onboarding: sensible defaults (salah, Quran, morning
 * adhkar, water, one kindness), the Ramadan presets, and the soft-cap count.
 */

export const DEFAULT_PRESET_KEYS: readonly string[] = ['salah', 'quran', 'adhkar_morning', 'water', 'kindness'];

/**
 * The preselected keys. During Ramadan itself the fast is preselected too;
 * in Sha'ban the Ramadan presets are only offered (highlighted), not chosen.
 */
export function defaultPresetSelection(opts: { inRamadan?: boolean } = {}): string[] {
  const keys = [...DEFAULT_PRESET_KEYS];
  if (opts.inRamadan) keys.push('ramadan_fast');
  return orderPresetKeys(keys);
}

/** Keeps known keys only, without duplicates, in the preset list's order (Ramadan ones after their category's). */
export function orderPresetKeys(keys: readonly string[]): string[] {
  const wanted = new Set(keys);
  return PRESETS.filter((p) => wanted.has(p.key)).map((p) => p.key);
}

export function togglePresetKey(keys: readonly string[], key: string): string[] {
  return keys.includes(key) ? keys.filter((k) => k !== key) : orderPresetKeys([...keys, key]);
}

/** Sections for the onboarding picker (no habits exist yet, so nothing is "added"). */
export function onboardingPresetSections(ramadanSeason: boolean, existing: readonly HabitRecord[] = []): PresetSection[] {
  return presetSections(existing, ramadanSeason);
}

export interface SelectionCount {
  /** Active habits after onboarding: existing active ones plus new picks (duplicates of existing presets skipped). */
  active: number;
  over: boolean;
  cap: number;
}

export function selectionCount(keys: readonly string[], existing: readonly HabitRecord[] = []): SelectionCount {
  const active = existing.filter((h) => h.archivedOn == null);
  const taken = new Set(active.map((h) => h.presetKey).filter(Boolean));
  const fresh = orderPresetKeys(keys).filter((k) => !taken.has(k)).length;
  const total = active.length + fresh;
  return { active: total, over: total > ACTIVE_HABIT_SOFT_CAP, cap: ACTIVE_HABIT_SOFT_CAP };
}
