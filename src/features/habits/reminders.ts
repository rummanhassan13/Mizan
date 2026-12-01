import type { HabitReminder } from '../../db/types';
import { RESOURCES, prayerLabel } from '../../i18n/labels';
import type { AppLanguage } from '../../i18n/rtl';
import { atClock, inQuietHours } from '../../notifications/time';
import type { QuietHoursPrefs } from '../../notifications/types';
import { PRAYERS, type PrayerName } from '../../prayer/times';
import { fillTemplate } from './strings';

/**
 * Pure helpers for habit reminders: a clock time (`HH:MM`) or a prayer anchor
 * with a minute offset ("10 min after Fajr"). Parsing, formatting, defaults,
 * duplicates and ordering live here so the editor stays thin.
 */

/** Soft limit per habit; the notification planner also caps non-prayer reminders at 6 a day. */
export const MAX_REMINDERS = 6;
export const REMINDER_OFFSET_MIN = -120;
export const REMINDER_OFFSET_MAX = 180;
export const REMINDER_OFFSET_STEP = 5;
/** A gentle default: shortly after the prayer, once the sunnah is done. */
export const DEFAULT_PRAYER_OFFSET = 10;

const CLOCK = /^([01]?\d|2[0-3]):([0-5]\d)$/;

/** Zero-padded `HH:MM`, or null when the text isn't a valid 24-hour time. */
export function normaliseClock(text: string): string | null {
  const m = CLOCK.exec(text.trim());
  if (!m) return null;
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

/** Clamps and rounds a prayer offset to the editor's range and step. */
export function clampReminderOffset(minutes: number): number {
  const n = Number.isFinite(minutes) ? minutes : 0;
  const stepped = Math.round(n / REMINDER_OFFSET_STEP) * REMINDER_OFFSET_STEP;
  return Math.min(REMINDER_OFFSET_MAX, Math.max(REMINDER_OFFSET_MIN, stepped));
}

/**
 * Whether a clock-time reminder falls inside quiet hours, where the planner
 * drops it. Prayer-anchored reminders are exempt from quiet hours, so never.
 */
export function reminderInQuietHours(r: HabitReminder, quiet: QuietHoursPrefs | null | undefined): boolean {
  if (r.kind !== 'clock' || !quiet) return false;
  // Any fixed date works: quiet hours are a daily clock range.
  const at = atClock('2000-01-03', r.time);
  return at !== null && inQuietHours(at, quiet);
}

/** A stable identity for a reminder (for keys and duplicate checks). */
export function reminderKey(r: HabitReminder): string {
  return r.kind === 'clock' ? `clock:${r.time}` : `prayer:${r.prayer}:${r.offsetMin}`;
}

/** True when two reminders in the list would fire at the same moment. */
export function hasDuplicateReminders(list: readonly HabitReminder[]): boolean {
  const seen = new Set<string>();
  for (const r of list) {
    const k = reminderKey(r);
    if (seen.has(k)) return true;
    seen.add(k);
  }
  return false;
}

/** Indexes of reminders that repeat an earlier one. */
export function duplicateReminderIndexes(list: readonly HabitReminder[]): number[] {
  const seen = new Set<string>();
  const out: number[] = [];
  list.forEach((r, i) => {
    const k = reminderKey(r);
    if (seen.has(k)) out.push(i);
    seen.add(k);
  });
  return out;
}

function clockMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Display order: clock reminders by time, then prayer reminders in prayer
 * order and by offset. Stable for equal items.
 */
export function sortReminders(list: readonly HabitReminder[]): HabitReminder[] {
  const rank = (r: HabitReminder): [number, number, number] =>
    r.kind === 'clock' ? [0, clockMinutes(r.time), 0] : [1, PRAYERS.indexOf(r.prayer), r.offsetMin];
  return list
    .map((r, i) => ({ r, i, k: rank(r) }))
    .sort((a, b) => a.k[0] - b.k[0] || a.k[1] - b.k[1] || a.k[2] - b.k[2] || a.i - b.i)
    .map((x) => x.r);
}

/** A clock reminder at a sensible time not already used (08:00, then 12:00, 18:00, 21:00…). */
export function defaultClockReminder(existing: readonly HabitReminder[] = []): HabitReminder {
  const used = new Set(existing.filter((r) => r.kind === 'clock').map((r) => (r as { time: string }).time));
  const candidates = ['08:00', '12:00', '18:00', '21:00', '06:00', '15:00', '10:00', '20:00'];
  const time = candidates.find((t) => !used.has(t)) ?? '09:00';
  return { kind: 'clock', time };
}

/** A prayer reminder ("10 min after Fajr") on the first prayer not already used. */
export function defaultPrayerReminder(existing: readonly HabitReminder[] = []): HabitReminder {
  const used = new Set(
    existing.filter((r) => r.kind === 'prayer').map((r) => (r as { prayer: PrayerName }).prayer),
  );
  const prayer = PRAYERS.find((p) => !used.has(p)) ?? 'fajr';
  return { kind: 'prayer', prayer, offsetMin: DEFAULT_PRAYER_OFFSET };
}

/** Whether another reminder may be added. */
export function canAddReminder(list: readonly HabitReminder[]): boolean {
  return list.length < MAX_REMINDERS;
}

const PRAYER_ALIASES: Record<string, PrayerName> = {
  fajr: 'fajr',
  fajar: 'fajr',
  subh: 'fajr',
  dhuhr: 'dhuhr',
  zuhr: 'dhuhr',
  zohr: 'dhuhr',
  duhr: 'dhuhr',
  jumuah: 'dhuhr',
  jummah: 'dhuhr',
  asr: 'asr',
  maghrib: 'maghrib',
  magrib: 'maghrib',
  isha: 'isha',
  esha: 'isha',
  ishaa: 'isha',
  'فجر': 'fajr',
  'ظہر': 'dhuhr',
  'عصر': 'asr',
  'مغرب': 'maghrib',
  'عشاء': 'isha',
  'عشا': 'isha',
};

/**
 * Parses a reminder written as text. Accepts:
 * - `07:30`, `7:30` (clock)
 * - `fajr`, `fajr+10`, `fajr -15`, `after fajr`, `10 min after fajr`,
 *   `15 before isha`, `isha 20` (prayer, offset in minutes; negative = before)
 * Returns null for anything it can't read.
 */
export function parseReminder(text: string): HabitReminder | null {
  const raw = text.trim().toLowerCase().replace(/[’']/g, '');
  if (!raw) return null;
  const clock = normaliseClock(raw);
  if (clock) return { kind: 'clock', time: clock };

  const words = raw.replace(/([+-])/g, ' $1 ').split(/\s+/).filter(Boolean);
  let prayer: PrayerName | null = null;
  let minutes: number | null = null;
  let sign = 1;
  let explicitSign = false;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (PRAYER_ALIASES[w]) {
      if (prayer) return null;
      prayer = PRAYER_ALIASES[w];
    } else if (/^\d{1,3}$/.test(w)) {
      if (minutes !== null) return null;
      minutes = Number(w);
    } else if (w === '+' || w === 'after') {
      sign = 1;
      explicitSign = true;
    } else if (w === '-' || w === 'before') {
      sign = -1;
      explicitSign = true;
    } else if (w === 'min' || w === 'mins' || w === 'minutes' || w === 'm' || w === 'at') {
      // filler
    } else {
      return null;
    }
  }
  if (!prayer) return null;
  if (minutes === null) minutes = explicitSign ? DEFAULT_PRAYER_OFFSET : 0;
  const offsetMin = sign * minutes;
  if (offsetMin < REMINDER_OFFSET_MIN || offsetMin > REMINDER_OFFSET_MAX) return null;
  return { kind: 'prayer', prayer, offsetMin };
}

/** Clock time for display: "7:30 AM" in English, "07:30" in Urdu. */
export function formatClockTime(time: string, language: AppLanguage): string {
  const clock = normaliseClock(time);
  if (!clock) return time;
  if (language === 'ur') return clock;
  const [h, m] = clock.split(':').map(Number);
  const suffix = h < 12 ? 'AM' : 'PM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

/** Reminder as a short phrase: "At 7:30 AM", "10 min after Fajr", "At Isha". */
export function formatReminder(r: HabitReminder, language: AppLanguage): string {
  const copy = RESOURCES[language].habitEditor;
  if (r.kind === 'clock') return fillTemplate(copy.reminderAt, { time: formatClockTime(r.time, language) });
  const prayer = prayerLabel(r.prayer, language);
  if (r.offsetMin === 0) return fillTemplate(copy.reminderAtPrayer, { prayer });
  const template = r.offsetMin > 0 ? copy.reminderAfter : copy.reminderBefore;
  return fillTemplate(template, { prayer, minutes: Math.abs(r.offsetMin) });
}

/** Replaces the reminder at `index` (out-of-range indexes leave the list unchanged). */
export function replaceReminder(list: readonly HabitReminder[], index: number, next: HabitReminder): HabitReminder[] {
  if (index < 0 || index >= list.length) return [...list];
  return list.map((r, i) => (i === index ? next : r));
}

export function removeReminder(list: readonly HabitReminder[], index: number): HabitReminder[] {
  return list.filter((_, i) => i !== index);
}

/** Switches a reminder between clock and prayer, keeping the list free of duplicates where possible. */
export function switchReminderKind(
  list: readonly HabitReminder[],
  index: number,
  kind: HabitReminder['kind'],
): HabitReminder[] {
  const current = list[index];
  if (!current || current.kind === kind) return [...list];
  const others = list.filter((_, i) => i !== index);
  const next = kind === 'clock' ? defaultClockReminder(others) : defaultPrayerReminder(others);
  return replaceReminder(list, index, next);
}
