import type { ExcusedPeriod, Habit, HijriLookup, Log } from '../engine/types';
import type { CalcMethod, Location, PrayerName, PrayerSettings } from '../prayer/times';

/**
 * Types for the notification planner. They mirror the app's stored records
 * structurally (settings.notifications, habit records, logs, excused
 * periods), so records can be passed in as they are.
 */

export type NotificationLanguage = 'en' | 'ur';

/** `HH:MM`, 24-hour clock, local time. */
export type ClockTime = string;

export interface QuietHoursPrefs {
  enabled: boolean;
  start: ClockTime;
  end: ClockTime;
}

/** Opt-ins for Sunnah nudges, one per occasion. */
export interface SunnahNudgePrefs {
  monThu: boolean;
  whiteDays: boolean;
  friday: boolean;
  lastTenNights: boolean;
  dhulHijjah: boolean;
  ashura: boolean;
  shawwal: boolean;
}

/** Same shape as `settings.notifications`. */
export interface NotificationPrefs {
  prayerReminders: boolean;
  /** Minutes before each adhan for a heads-up; 0 turns it off. */
  prayerHeadsUpMin: number;
  checkIns: boolean;
  habitReminders: boolean;
  ramadanCountdown: boolean;
  quietHours: QuietHoursPrefs;
  sunnah: SunnahNudgePrefs;
}

/** A habit reminder: a clock time, or minutes after (negative: before) a prayer. */
export type HabitReminder =
  | { kind: 'clock'; time: ClockTime }
  | { kind: 'prayer'; prayer: PrayerName; offsetMin: number };

/** The habit fields the planner reads. A stored habit record fits as is. */
export interface ReminderHabit extends Habit {
  name: string;
  reminders: readonly HabitReminder[];
  presetKey?: string | null;
}

export interface PlannerInput {
  /** The moment the plan is made; nothing is planned at or before it. */
  now: Date;
  language: NotificationLanguage;
  prefs: NotificationPrefs;
  /** Null until the user sets a location: prayer-based items are then skipped. */
  location: Location | null;
  prayerSettings: PrayerSettings;
  habits: readonly ReminderHabit[];
  /** Logs (any dates; only today's are read) used to skip done reminders and check-ins. */
  todayLogs: readonly Log[];
  excused: readonly ExcusedPeriod[];
  /** The user's Hijri offset (−2…+2), for nudges and the Ramadan countdown. */
  hijriOffset: number;
  /** Optional lookup; defaults to Umm al-Qura with `hijriOffset`. */
  hijri?: HijriLookup;
  /** The habit that tracks the five prayers; defaults to the `salah` preset. */
  salahHabitId?: string | null;
  /** Days in the rolling window, starting today (default 7). */
  days?: number;
  /** Most notifications to keep pending (default 60, under iOS's 64). */
  maxPending?: number;
}

export type NotificationKind = 'prayer' | 'headsUp' | 'checkIn' | 'habit' | 'sunnah' | 'ramadan';

/** Android channels: adhan and heads-up; check-ins and habits; seasonal nudges. */
export type ChannelId = 'prayer' | 'reminders' | 'nudges';

export interface PlannedNotification {
  /** Stable identity, e.g. `prayer:2026-12-01:asr` or `habit:<id>:2026-12-01:0`. */
  key: string;
  kind: NotificationKind;
  channel: ChannelId;
  /** ISO timestamp. */
  fireAt: string;
  title: string;
  body: string;
  /** Prayer name, habit id or occasion; never a habit name. */
  ref: string | null;
  /** Routing data for a tap. Strings only, no habit names. */
  data: Record<string, string>;
}

/** The settings fields the planner reads. The app's settings record fits as is. */
export interface PlannerSettings {
  language: NotificationLanguage;
  hijriOffset: number;
  notifications: NotificationPrefs;
  calcMethod: CalcMethod;
  asrMethod: PrayerSettings['asr'];
  highLatRule: PrayerSettings['highLatitudeRule'];
  prayerAdjustments?: Partial<Record<PrayerName, number>> | null;
  lat: number | null;
  lng: number | null;
}

/** Everything the app holds that the planner needs, as stored. */
export interface AppSnapshot {
  settings: PlannerSettings;
  habits: readonly ReminderHabit[];
  /** At least today's logs. */
  logs: readonly Log[];
  excused: readonly ExcusedPeriod[];
}

/**
 * One pending OS notification, as persisted by the caller. Same shape as the
 * database's `ScheduledNotificationRecord`. The `osId` encodes the plan key
 * and a content fingerprint, so unchanged notifications are left alone.
 */
export interface ScheduledEntry {
  osId: string;
  kind: string;
  ref: string | null;
  fireAt: string;
}
