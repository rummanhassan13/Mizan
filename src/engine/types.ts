/**
 * Core domain types for the marble engine.
 *
 * The engine is pure TypeScript: logs (and the habits/excused periods they
 * refer to) go in, marbles, streaks, haze and month summaries come out.
 * Nothing in src/engine may import React, Expo or any native module.
 */

/** A calendar date in the user's local time zone, formatted `YYYY-MM-DD`. */
export type LocalDate = string;

export type CategoryKey = 'huquq_allah' | 'huquq_ibad' | 'body' | 'ilm';

export type HabitKind = 'good' | 'bad';

export type Schedule =
  | { type: 'daily' }
  /** 0 = Sunday … 6 = Saturday */
  | { type: 'weekdays'; days: number[] }
  /** Sunnah rules: Mondays & Thursdays, or the white days (13–15 of each Hijri month). */
  | { type: 'sunnah'; rule: 'mon_thu' | 'white_days' };

/**
 * The parts of a habit that decide what a day asks for. They can be edited
 * after the habit has history, so earlier days keep the rules they had.
 */
export interface HabitRules {
  schedule: Schedule;
  targetCount?: number;
  marblePerUnit?: boolean;
}

/** Rules a habit followed before an edit, on every day up to and including `until`. */
export interface PastRules extends HabitRules {
  until: LocalDate;
}

/** A stretch the habit was archived and later restored: `from` inclusive, `to` (the restore date) exclusive. */
export interface HabitPause {
  from: LocalDate;
  to: LocalDate;
}

/** A season a habit belongs to: it is only due inside it (Ramadan presets). */
export type HabitSeason = 'ramadan';

export interface Habit {
  id: string;
  categoryKey: CategoryKey;
  kind: HabitKind;
  schedule: Schedule;
  /** Daily target for count habits (e.g. 8 glasses). Defaults to 1. */
  targetCount?: number;
  /**
   * When true, every unit up to the target drops its own marble
   * (the five daily salah: one chip, five pips, one marble per prayer).
   * Otherwise a count habit drops a single marble when the target is met.
   */
  marblePerUnit?: boolean;
  /** Index into the category's colour family. */
  shade: number;
  /**
   * Which excused-period scope pauses this habit. Habits tagged
   * `salah_fasting` pause under both scopes; everything else pauses only
   * under the `all` scope. Dhikr and dua keep going during a salah/fasting excuse.
   */
  excuseGroup?: 'salah_fasting';
  /** First local date the habit exists on. */
  createdOn: LocalDate;
  /** First local date the habit no longer exists on (archived). */
  archivedOn?: LocalDate | null;
  /** Due only inside this season (Ramadan: Hijri month 9), whatever the schedule says. */
  season?: HabitSeason | null;
  /**
   * Rules before each edit, oldest first, with ascending `until`. The habit's
   * own schedule, target and marblePerUnit apply after the last `until`.
   */
  pastRules?: PastRules[];
  /** Earlier archived stretches, oldest first. The habit didn't exist on those days. */
  pauses?: HabitPause[];
}

export type LogType = 'done' | 'intended' | 'resisted' | 'slipped';

/** The five daily prayers, in order. A salah log can say which one it was. */
export type SalahPrayer = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export interface Log {
  id: string;
  habitId: string;
  localDate: LocalDate;
  type: LogType;
  /** Units for count habits; 1 for everything else. */
  count: number;
  /** ISO timestamp; orders marble drops within a day. */
  createdAt: string;
  /** Undo sets this instead of deleting, so reviews stay accurate. */
  undoneAt?: string | null;
  /**
   * Set when the user makes tawbah on a slipped log. Stored on the log
   * (not the marble) so marbles can always be rebuilt from logs alone.
   */
  repentedAt?: string | null;
  /**
   * Which prayer a salah "done" log was for. Absent on logs made before
   * per-prayer logging (and on every other habit): those count in order from
   * Fajr. The engine never reads it: marbles stay `good:<habit>:<date>:<n>`,
   * numbered by unit in log order, so tagging changes no marble id.
   */
  prayer?: SalahPrayer | null;
}

export interface ExcusedPeriod {
  id: string;
  start: LocalDate;
  /** Inclusive. Null while the period is still open. */
  end: LocalDate | null;
  scope: 'all' | 'salah_fasting';
}

export type MarbleKind =
  | 'good'
  | 'intended'
  | 'resisted'
  | 'slipped'
  | 'tawbah'
  | 'gold'
  | 'moon';

export interface Marble {
  /** Stable across rebuilds, so stored positions keep matching. */
  id: string;
  kind: MarbleKind;
  habitId: string;
  categoryKey: CategoryKey;
  shade: number;
  date: LocalDate;
  logId?: string;
  /** Fraction of the jar's fillable area this marble occupies. */
  size: number;
  /** ISO timestamp used to order drops. */
  at: string;
}

/**
 * One day's capacity, frozen once marbles have dropped on it (or the day has
 * passed), so later edits (an excused period ended or deleted, a habit
 * added, archived or edited) never resize marbles already in the jar.
 */
export interface FrozenUnit {
  /** Size of one marble unit on that day. */
  unit: number;
  /** Jar volume the day was expected to use (`unit` × units expected that day). */
  volume: number;
}

export type FrozenUnits = Record<LocalDate, FrozenUnit>;

/** A month jar: either a Gregorian month or a Hijri month. */
export interface Period {
  mode: 'gregorian' | 'hijri';
  /** `2026-12` or `1448-07`. */
  key: string;
  /** Every local date in the period, in order. Supplied by the calendar module. */
  days: LocalDate[];
}

/** The Hijri lookup the engine needs, injected so the engine stays pure. */
export interface HijriLookup {
  (date: LocalDate): { year: number; month: number; day: number };
}
