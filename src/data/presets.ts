import type { CategoryKey, HabitKind, Schedule } from '../engine/types';

/**
 * Categories and preset habits offered in onboarding.
 * Names are English source strings; Urdu comes from i18n.
 * Niyyah lines are left for the user to write in their own words.
 */

export interface Category {
  key: CategoryKey;
  name: string;
  sort: number;
}

export const CATEGORIES: readonly Category[] = [
  { key: 'huquq_allah', name: 'Huquq Allah', sort: 0 },
  { key: 'huquq_ibad', name: 'Huquq al-Ibad', sort: 1 },
  { key: 'body', name: 'Body as amanah', sort: 2 },
  { key: 'ilm', name: 'Ilm', sort: 3 },
];

export interface PresetHabit {
  key: string;
  categoryKey: CategoryKey;
  kind: HabitKind;
  name: string;
  schedule: Schedule;
  targetCount?: number;
  unit?: string;
  marblePerUnit?: boolean;
  excuseGroup?: 'salah_fasting';
  /** Offered only in a season (e.g. Ramadan presets). */
  season?: 'ramadan';
}

const daily: Schedule = { type: 'daily' };

export const PRESETS: readonly PresetHabit[] = [
  // Huquq Allah
  { key: 'salah', categoryKey: 'huquq_allah', kind: 'good', name: 'Five daily salah', schedule: daily, targetCount: 5, unit: 'prayers', marblePerUnit: true, excuseGroup: 'salah_fasting' },
  { key: 'quran', categoryKey: 'huquq_allah', kind: 'good', name: 'Quran', schedule: daily, targetCount: 2, unit: 'pages' },
  { key: 'adhkar_morning', categoryKey: 'huquq_allah', kind: 'good', name: 'Morning adhkar', schedule: daily },
  { key: 'adhkar_evening', categoryKey: 'huquq_allah', kind: 'good', name: 'Evening adhkar', schedule: daily },
  { key: 'tahajjud', categoryKey: 'huquq_allah', kind: 'good', name: 'Tahajjud', schedule: daily, excuseGroup: 'salah_fasting' },
  { key: 'duha', categoryKey: 'huquq_allah', kind: 'good', name: 'Duha', schedule: daily, excuseGroup: 'salah_fasting' },
  { key: 'sunnah_fasts', categoryKey: 'huquq_allah', kind: 'good', name: 'Sunnah fasts', schedule: { type: 'sunnah', rule: 'mon_thu' }, excuseGroup: 'salah_fasting' },
  { key: 'delay_salah', categoryKey: 'huquq_allah', kind: 'bad', name: 'Delaying salah past its time', schedule: daily, excuseGroup: 'salah_fasting' },

  // Huquq al-Ibad
  { key: 'parents', categoryKey: 'huquq_ibad', kind: 'good', name: 'Call or help parents', schedule: daily },
  { key: 'sadaqah', categoryKey: 'huquq_ibad', kind: 'good', name: 'Sadaqah', schedule: daily },
  { key: 'kindness', categoryKey: 'huquq_ibad', kind: 'good', name: 'One act of kindness', schedule: daily },
  { key: 'family_ties', categoryKey: 'huquq_ibad', kind: 'good', name: 'Keep family ties', schedule: daily },
  { key: 'help_home', categoryKey: 'huquq_ibad', kind: 'good', name: 'Help at home', schedule: daily },
  { key: 'backbiting', categoryKey: 'huquq_ibad', kind: 'bad', name: 'Backbiting', schedule: daily },
  { key: 'harsh_words', categoryKey: 'huquq_ibad', kind: 'bad', name: 'Harsh words or swearing', schedule: daily },
  { key: 'broken_promises', categoryKey: 'huquq_ibad', kind: 'bad', name: 'Breaking promises', schedule: daily },

  // Body as amanah
  { key: 'water', categoryKey: 'body', kind: 'good', name: 'Water', schedule: daily, targetCount: 8, unit: 'glasses' },
  { key: 'sleep_early', categoryKey: 'body', kind: 'good', name: 'Sleep on time', schedule: daily },
  { key: 'exercise', categoryKey: 'body', kind: 'good', name: 'Walk or exercise', schedule: daily },
  { key: 'moderation', categoryKey: 'body', kind: 'good', name: 'Eat in moderation', schedule: daily },
  { key: 'smoking', categoryKey: 'body', kind: 'bad', name: 'Smoking', schedule: daily },
  { key: 'junk_food', categoryKey: 'body', kind: 'bad', name: 'Junk food', schedule: daily },
  { key: 'late_nights', categoryKey: 'body', kind: 'bad', name: 'Late nights', schedule: daily },

  // Ilm
  { key: 'islamic_book', categoryKey: 'ilm', kind: 'good', name: 'Read an Islamic book', schedule: daily },
  { key: 'learn_hadith', categoryKey: 'ilm', kind: 'good', name: 'Learn one hadith', schedule: daily },
  { key: 'halaqah', categoryKey: 'ilm', kind: 'good', name: 'Attend a halaqah', schedule: { type: 'weekdays', days: [5] } },
  { key: 'arabic_words', categoryKey: 'ilm', kind: 'good', name: 'Learn Arabic words', schedule: daily, targetCount: 3, unit: 'words' },
  { key: 'doomscrolling', categoryKey: 'ilm', kind: 'bad', name: 'Doomscrolling', schedule: daily },
  { key: 'phone_time', categoryKey: 'ilm', kind: 'bad', name: 'Wasting time on the phone', schedule: daily },

  // Ramadan
  { key: 'ramadan_fast', categoryKey: 'huquq_allah', kind: 'good', name: 'Fasting', schedule: daily, excuseGroup: 'salah_fasting', season: 'ramadan' },
  { key: 'taraweeh', categoryKey: 'huquq_allah', kind: 'good', name: 'Taraweeh', schedule: daily, excuseGroup: 'salah_fasting', season: 'ramadan' },
  { key: 'daily_juz', categoryKey: 'huquq_allah', kind: 'good', name: 'Daily juz', schedule: daily, season: 'ramadan' },
];

/** Soft cap that keeps the jar readable and the routine realistic. */
export const ACTIVE_HABIT_SOFT_CAP = 12;
