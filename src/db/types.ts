import type { MonthSummary } from '../engine/summary';
import type { CategoryKey, ExcusedPeriod, FrozenUnits, Habit, LocalDate, Log } from '../engine/types';
import type { CalcMethod, PrayerName, PrayerSettings } from '../prayer/times';

/**
 * Plain record types for the local database. They extend the engine's types,
 * so a record can be handed straight to `buildJar()`, `streakInfo()` and friends.
 * Everything here is JSON-serialisable (no Dates, no class instances).
 */

/** `HH:MM`, 24-hour clock, local time. */
export type ClockTime = string;

/** A habit reminder: a clock time, or minutes after (or before, if negative) a prayer. */
export type HabitReminder =
  | { kind: 'clock'; time: ClockTime }
  | { kind: 'prayer'; prayer: PrayerName; offsetMin: number };

export interface CategoryRecord {
  key: CategoryKey;
  name: string;
  /** Marble colour family name, e.g. `emerald`. Shades live in src/theme/palette.ts. */
  colourFamily: string;
  sort: number;
}

/** A habit as stored. Every optional engine field is made explicit. */
export interface HabitRecord extends Habit {
  name: string;
  /** The user's own intention line. Empty string when not written. */
  niyyah: string;
  targetCount: number;
  marblePerUnit: boolean;
  excuseGroup?: 'salah_fasting';
  /** Unit label for count habits (`glasses`, `pages`), or null. */
  unit: string | null;
  reminders: HabitReminder[];
  isPreset: boolean;
  /** Key of the preset it was created from (`salah`, `water`…), or null for custom habits. */
  presetKey: string | null;
  archivedOn: LocalDate | null;
  sort: number;
  createdAt: string;
  updatedAt: string;
  /*
   * Inherited from Habit and managed by the store, never by the editor:
   * `season` (Ramadan presets), `pastRules` (rules before each edit) and
   * `pauses` (earlier archived stretches). Left out when empty.
   */
}

/** A log as stored. Carries the Hijri date (`YYYY-MM-DD` in AH) worked out at log time. */
export interface LogRecord extends Log {
  hijriDate: string;
  undoneAt: string | null;
  repentedAt: string | null;
  /*
   * `prayer` (inherited from Log): which prayer a salah log was for. Left out
   * when there is none (every non-salah log, and salah logs made before v3).
   */
}

export interface ExcusedPeriodRecord extends ExcusedPeriod {
  /** Optional private reason. Never leaves the phone, never shown outside settings. */
  reason: string | null;
  createdAt: string;
}

export type MonthMode = 'gregorian' | 'hijri';

/** One month jar. Open while `sealedAt` is null. */
export interface JarRecord {
  periodKey: string;
  periodType: MonthMode;
  /** Handwritten-style label: `Rajab 1448` or `December 2026`. */
  label: string;
  openedAt: string;
  sealedAt: string | null;
  /** Month review numbers frozen at seal time. Null while open. */
  summary: MonthSummary | null;
  /**
   * Each lived day's marble unit, frozen so later edits never resize marbles
   * already in the jar (see `freezeUnits` in the engine). Missing until a day is frozen.
   */
  units?: FrozenUnits | null;
  /**
   * When the seal ceremony (cork, label, slide to the shelf) was shown. A
   * sealed jar without it still owes the ceremony, even if it was sealed by
   * a background task in another JS context. Missing means not shown.
   */
  sealSeenAt?: string | null;
}

/** A settled marble's cached position, so the jar looks the same on every open. */
export interface MarblePosition {
  marbleId: string;
  x: number;
  y: number;
  /** Rotation in radians. */
  angle: number;
}

/** OS ids of pending local notifications, so they can be cancelled and rebuilt cleanly. */
export interface ScheduledNotificationRecord {
  osId: string;
  /** Free-form kind owned by the notifications module (`prayer`, `habit`, `checkin`, `sunnah`…). */
  kind: string;
  /** What it refers to (habit id, prayer name…), or null. */
  ref: string | null;
  /** ISO timestamp. */
  fireAt: string;
}

export interface QuietHours {
  enabled: boolean;
  start: ClockTime;
  end: ClockTime;
}

/** Opt-ins for Sunnah nudges, one per occasion. All off by default. */
export interface SunnahNudges {
  monThu: boolean;
  whiteDays: boolean;
  friday: boolean;
  lastTenNights: boolean;
  dhulHijjah: boolean;
  ashura: boolean;
  shawwal: boolean;
}

export interface NotificationPrefs {
  /** Adhan-time reminders for the five prayers. */
  prayerReminders: boolean;
  /** Minutes before each adhan for a heads-up; 0 turns it off. */
  prayerHeadsUpMin: number;
  /** Gentle "Prayed Asr?" check-ins before the next prayer when not logged. */
  checkIns: boolean;
  /** Per-habit reminders (each habit's own `reminders` list). */
  habitReminders: boolean;
  /** Ramadan countdown nudges at 30, 10, 3 and 1 days. */
  ramadanCountdown: boolean;
  /** Quiet hours for non-prayer reminders. */
  quietHours: QuietHours;
  sunnah: SunnahNudges;
}

export type Language = 'en' | 'ur';
export type ThemePreference = 'system' | 'light' | 'dark';
export type AsrMethod = PrayerSettings['asr'];
export type HighLatRule = PrayerSettings['highLatitudeRule'];
export type PrayerAdjustments = Record<PrayerName, number>;

export interface Settings {
  name: string;
  language: Language;
  theme: ThemePreference;
  monthMode: MonthMode;
  /** −2…+2 days on top of Umm al-Qura, for local moon sighting. */
  hijriOffset: number;
  lat: number | null;
  lng: number | null;
  city: string | null;
  /** ISO 3166-1 alpha-2, upper case. */
  countryCode: string | null;
  calcMethod: CalcMethod;
  asrMethod: AsrMethod;
  highLatRule: HighLatRule;
  prayerAdjustments: PrayerAdjustments;
  sounds: boolean;
  haptics: boolean;
  reducedMotion: boolean;
  /** Flags only; the PIN hash and backup passphrase live in secure storage elsewhere. */
  appLockEnabled: boolean;
  appLockBiometric: boolean;
  notifications: NotificationPrefs;
  /** v1.1 feature flag for moon marbles. */
  moonMarbles: boolean;
  /** Hijri year whose first day of Ramadan the user confirmed (stops the "Confirm first day" prompt). */
  ramadanConfirmedYear: number | null;
  /** Local date the user last answered "Not here yet" to that prompt (hides it for the day). */
  ramadanPromptDismissedOn: string | null;
  onboarded: boolean;
}

/** A partial settings update. Nested groups merge one level deep. */
export type SettingsPatch = Partial<
  Omit<Settings, 'notifications' | 'prayerAdjustments'>
> & {
  prayerAdjustments?: Partial<PrayerAdjustments>;
  notifications?: Partial<Omit<NotificationPrefs, 'quietHours' | 'sunnah'>> & {
    quietHours?: Partial<QuietHours>;
    sunnah?: Partial<SunnahNudges>;
  };
};

/** Editable habit fields. Ids, dates and bookkeeping are managed by the repository/store. */
export type HabitPatch = Partial<
  Pick<
    HabitRecord,
    | 'name'
    | 'niyyah'
    | 'categoryKey'
    | 'kind'
    | 'schedule'
    | 'targetCount'
    | 'unit'
    | 'marblePerUnit'
    | 'excuseGroup'
    | 'shade'
    | 'reminders'
    | 'sort'
    | 'archivedOn'
  >
>;

/** What the repository can change on a habit: the editable fields plus the history the store keeps. */
export type HabitUpdate = HabitPatch & Partial<Pick<HabitRecord, 'season' | 'pastRules' | 'pauses'>>;

export type ExcusedPatch = Partial<Pick<ExcusedPeriodRecord, 'start' | 'end' | 'scope' | 'reason'>>;

export interface LogQuery {
  habitId?: string;
  /** Inclusive local-date bounds. */
  from?: LocalDate;
  to?: LocalDate;
}

/**
 * Bump when BackupData's shape changes; `parseBackup` upgrades older versions.
 * v2: habit history, frozen jar units, seal flag. v3: `prayer` on salah logs.
 */
export const BACKUP_VERSION = 3;
export const BACKUP_FORMAT = 'mizan-backup';

/** A plain, JSON-serialisable copy of the whole database. Encryption happens elsewhere. */
export interface BackupData {
  format: typeof BACKUP_FORMAT;
  version: number;
  /** PRAGMA user_version of the database that produced it. */
  schemaVersion: number;
  exportedAt: string;
  settings: Settings;
  habits: HabitRecord[];
  logs: LogRecord[];
  excusedPeriods: ExcusedPeriodRecord[];
  jars: JarRecord[];
  marblePositions: Array<MarblePosition & { jarKey: string }>;
}
