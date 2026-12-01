import { PRESETS } from '../data/presets';
import type { CategoryKey, MarbleKind } from '../engine/types';
import { en } from './resources/en';
import { ur } from './resources/ur';
import type { AppLanguage } from './rtl';
import type { TranslationShape } from './resources/en';

/**
 * Pure label lookups for dynamic keys (presets, categories, marble kinds,
 * units, weekdays). They read the resource objects directly, so they work in
 * tests, in notifications code and outside React.
 */

export const RESOURCES: Record<AppLanguage, TranslationShape> = { en, ur };

/** English and Urdu both have CLDR plural categories `one` and `other`. */
export function pluralCategory(count: number): 'one' | 'other' {
  return count === 1 ? 'one' : 'other';
}

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k: string) => (k in values ? String(values[k]) : m));
}

/** Translated preset habit name, or undefined for an unknown key. */
export function presetName(key: string, language: AppLanguage): string | undefined {
  return (RESOURCES[language].presets as Record<string, string>)[key];
}

/** Translated category name ("Huquq Allah" / "حقوق اللہ"). */
export function categoryName(key: CategoryKey, language: AppLanguage): string {
  return RESOURCES[language].categories[key].name;
}

/** Plain-language gloss of a category ("Rights of Allah"). */
export function categoryShortName(key: CategoryKey, language: AppLanguage): string {
  return RESOURCES[language].categories[key].short;
}

/** Marble kind name for legends and accessibility ("Resisted"). */
export function marbleKindName(kind: MarbleKind, language: AppLanguage): string {
  return RESOURCES[language].marbles[kind].name;
}

export interface NamedHabit {
  name: string;
  presetKey?: string | null;
}

/**
 * The name to show for a habit. A preset the user hasn't renamed (its stored
 * name still equals the English preset name) shows in the UI language; a
 * renamed or custom habit always shows exactly what the user wrote.
 */
export function habitDisplayName(habit: NamedHabit, language: AppLanguage): string {
  if (!habit.presetKey) return habit.name;
  const preset = PRESETS.find((p) => p.key === habit.presetKey);
  if (!preset || preset.name !== habit.name) return habit.name;
  return presetName(habit.presetKey, language) ?? habit.name;
}

const KNOWN_UNITS = ['prayers', 'pages', 'glasses', 'words', 'minutes', 'times'] as const;

/**
 * "8 glasses" / "8 گلاس". Known preset units are translated and pluralised;
 * a custom unit is shown as the user typed it after the number.
 */
export function unitLabel(unit: string | null | undefined, count: number, language: AppLanguage): string {
  if (unit && (KNOWN_UNITS as readonly string[]).includes(unit)) {
    const units = RESOURCES[language].units as Record<string, string>;
    return fill(units[`${unit}_${pluralCategory(count)}`], { count });
  }
  return unit ? `${count} ${unit}` : String(count);
}

/** Weekday name; 0 = Sunday … 6 = Saturday. */
export function weekdayName(day: number, language: AppLanguage, form: 'short' | 'long' = 'short'): string {
  const table = RESOURCES[language].weekdays[form] as Record<string, string>;
  return table[String(((day % 7) + 7) % 7)];
}

/** Translated prayer name; pass `friday` to show Dhuhr as Jumu'ah. */
export function prayerLabel(
  name: 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha',
  language: AppLanguage,
  options: { friday?: boolean } = {},
): string {
  const p = RESOURCES[language].prayers;
  return name === 'dhuhr' && options.friday ? p.jumuah : p[name];
}
