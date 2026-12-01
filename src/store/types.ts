import type { StoreApi } from 'zustand/vanilla';
import type { MonthSummary } from '../engine/summary';
import type {
  CategoryKey,
  HabitKind,
  HabitSeason,
  LocalDate,
  Marble,
  Period,
  SalahPrayer,
  Schedule,
} from '../engine/types';
import type {
  BackupData,
  CategoryRecord,
  ExcusedPatch,
  ExcusedPeriodRecord,
  HabitPatch,
  HabitRecord,
  HabitReminder,
  JarRecord,
  LogRecord,
  MarblePosition,
  Settings,
  SettingsPatch,
} from '../db/types';
import type { Repository } from '../db/repository';

/** What the screens need to create a habit. Everything but name, category and kind is optional. */
export interface NewHabitInput {
  name: string;
  categoryKey: CategoryKey;
  kind: HabitKind;
  niyyah?: string;
  /** Defaults to daily. Bad habits are always watched daily. */
  schedule?: Schedule;
  /** Daily target for count habits; defaults to 1. Ignored for bad habits. */
  targetCount?: number;
  unit?: string | null;
  /** One marble per unit up to the target (the five daily salah). */
  marblePerUnit?: boolean;
  excuseGroup?: 'salah_fasting';
  /** Due only in this season (the Ramadan presets). */
  season?: HabitSeason | null;
  reminders?: HabitReminder[];
  /** Index into the category's colour family; defaults to the first free shade. */
  shade?: number;
  /** Set when created from a preset. */
  presetKey?: string | null;
}

export interface OnboardingInput {
  /** Preset keys from src/data/presets.ts, in the order they should appear. */
  presetKeys: readonly string[];
  customHabits?: readonly NewHabitInput[];
  /** Name, language, location, methods, month mode… `onboarded` is set for you. */
  settings: SettingsPatch;
}

/** Returned whenever the number of active habits can grow. */
export interface HabitWriteResult {
  habit: HabitRecord;
  activeCount: number;
  /** More than 12 active habits: show a gentle warning, never block. */
  overSoftCap: boolean;
}

/** Today's state of one habit, for its chip under the jar. */
export interface HabitChip {
  habit: HabitRecord;
  /** Due on this date by its schedule (bad habits are always due). */
  scheduled: boolean;
  /** Paused by an excused period on this date. */
  excused: boolean;
  /** Units done (count habits keep counting past the target). */
  units: number;
  target: number;
  /** units / target, capped at 1, for the progress ring. */
  progress: number;
  /** Good: target reached. Bad: resisted at least once and never slipped. */
  met: boolean;
  intended: boolean;
  resisted: number;
  slipped: number;
  /** This date's slips without tawbah, newest last: drives the "Make tawbah" link. */
  unrepentedSlipLogIds: string[];
  /** Current streak of met scheduled days. */
  streak: number;
  /** Something logged on this date can be undone (long-press). */
  canUndo: boolean;
}

export interface ChipGroup {
  category: CategoryRecord;
  chips: HabitChip[];
}

/** Result of a log action, for animations and motivation lines. */
export interface LogDoneOptions {
  /** Which prayer this salah log was for. */
  prayer?: SalahPrayer | null;
}

export interface LogOutcome {
  log: LogRecord;
  /** The habit's chip after the log. */
  chip: HabitChip;
  /** This tap reached the daily target. */
  targetMetNow: boolean;
  /** This tap completed a seventh day in a row: a gold marble dropped. */
  goldEarned: boolean;
}

export interface CurrentJar {
  period: Period;
  label: string;
  jar: JarRecord | null;
  marbles: Marble[];
  /** Sum of marble sizes; 1 is exactly full. */
  fill: number;
  /** 0 (clear) … 5. */
  haze: number;
}

export interface ShelfYear {
  mode: 'gregorian' | 'hijri';
  year: number;
  /** Sealed jars of that year, oldest month first (up to twelve niches). */
  jars: JarRecord[];
}

export interface HabitConsistency {
  habit: HabitRecord;
  expected: number;
  met: number;
}

export interface MonthReview {
  periodKey: string;
  label: string;
  period: Period;
  jar: JarRecord | null;
  marbles: Marble[];
  fill: number;
  /** Recomputed live from logs, so tawbah made after the seal shows. */
  summary: MonthSummary;
  bestHabit: HabitRecord | null;
  /** Habits that existed during the month, with how many expected days were met. */
  habits: HabitConsistency[];
}

export interface SoftCapInfo {
  active: number;
  cap: number;
  over: boolean;
  atOrOver: boolean;
}

/** Plain data held by the store. */
export interface MizanData {
  ready: boolean;
  /** The user's local date; refreshed at midnight, on foreground and before every log. */
  today: LocalDate;
  settings: Settings;
  categories: CategoryRecord[];
  /** Every habit, archived ones included (past jars need them), ordered by sort. */
  habits: HabitRecord[];
  /** Every log, undone ones included, in creation order. */
  logs: LogRecord[];
  excused: ExcusedPeriodRecord[];
  /** Every jar row, oldest first. */
  jars: JarRecord[];
  /** Jars sealed since the screen last acknowledged them (month-end animation). */
  justSealed: JarRecord[];
}

export interface MizanActions {
  /** Loads everything from the repository, seals finished months and opens the current jar. */
  init(): void;
  /** Re-reads the clock; on a new day seals finished jars. Returns true when the date changed. */
  refreshToday(): boolean;

  completeOnboarding(input: OnboardingInput): { habits: HabitRecord[]; activeCount: number; overSoftCap: boolean };
  setSettings(patch: SettingsPatch): Settings;

  addHabit(input: NewHabitInput): HabitWriteResult;
  updateHabit(id: string, patch: HabitPatch): HabitRecord;
  archiveHabit(id: string): HabitRecord;
  restoreHabit(id: string): HabitWriteResult;
  deleteHabit(id: string): void;
  reorderHabits(ids: readonly string[]): void;

  /**
   * Logs units of a good habit. `prayer` tags a salah log with the prayer it
   * was for (one unit per prayer: the prayer tab and the salah chip use
   * `logPrayer`, which checks the prayer isn't logged yet).
   */
  logDone(habitId: string, count?: number, opts?: LogDoneOptions): LogOutcome;
  /**
   * Logs one specific prayer on the salah habit. Returns null (and logs
   * nothing) when that prayer is already logged today.
   */
  logPrayer(habitId: string, prayer: SalahPrayer): LogOutcome | null;
  /**
   * Undoes the log behind one of today's prayers (only that one, unlike
   * `undoToday`, which takes back the newest log). Null when it isn't logged.
   */
  undoPrayer(habitId: string, prayer: SalahPrayer): LogRecord | null;
  logIntended(habitId: string): LogOutcome;
  logResisted(habitId: string): LogOutcome;
  logSlipped(habitId: string): LogOutcome;
  undoToday(habitId: string): LogRecord | null;
  makeTawbah(logId: string): LogRecord;

  startExcused(input: {
    scope: 'all' | 'salah_fasting';
    reason?: string | null;
    start?: LocalDate;
  }): ExcusedPeriodRecord;
  endExcused(id: string, end?: LocalDate): ExcusedPeriodRecord;
  updateExcused(id: string, patch: ExcusedPatch): ExcusedPeriodRecord;
  deleteExcused(id: string): void;

  sealPendingJars(): JarRecord[];
  acknowledgeSealed(): void;
  saveMarblePositions(jarKey: string, positions: readonly MarblePosition[]): void;
  loadMarblePositions(jarKey: string): MarblePosition[];

  exportBackup(): BackupData;
  importBackup(raw: unknown): BackupData;
  deleteEverything(): void;
}

export type MizanState = MizanData & MizanActions;
export type MizanStore = StoreApi<MizanState>;

export interface StoreDeps {
  repo: Repository;
  /** Clock; injectable for tests. */
  now?: () => Date;
  /** Id generator; the app passes expo-crypto's randomUUID. */
  newId?: () => string;
}
