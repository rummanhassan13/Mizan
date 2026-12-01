import type { LocalDate } from '../engine/types';
import type {
  BackupData,
  CategoryRecord,
  ExcusedPatch,
  ExcusedPeriodRecord,
  HabitUpdate,
  HabitRecord,
  JarRecord,
  LogQuery,
  LogRecord,
  MarblePosition,
  ScheduledNotificationRecord,
  Settings,
  SettingsPatch,
} from './types';

/**
 * The local data layer. Two implementations share this contract (and one
 * test suite): SQLite for the app, in-memory for tests.
 *
 * All calls are synchronous: expo-sqlite's sync API keeps writes ordered and
 * lets the store update state in the same tick as the tap. Reads return
 * fresh copies, so callers can never mutate stored data by accident.
 * Business rules (what a tap means, what can be undone) live in the store.
 */
export interface Repository {
  // Settings ---------------------------------------------------------------
  getSettings(): Settings;
  /** Merges the patch into stored settings and returns the result. */
  updateSettings(patch: SettingsPatch): Settings;

  // Categories (fixed, seeded by the first migration) -----------------------
  listCategories(): CategoryRecord[];

  // Habits -----------------------------------------------------------------
  /** All habits ordered by `sort`, archived ones included unless asked otherwise. */
  listHabits(opts?: { includeArchived?: boolean }): HabitRecord[];
  getHabit(id: string): HabitRecord | null;
  insertHabit(habit: HabitRecord): void;
  /** Applies the patch, bumps `updatedAt`, and returns the updated habit. Throws if missing. */
  updateHabit(id: string, patch: HabitUpdate, updatedAt: string): HabitRecord;
  /** Deletes a habit and every log of it. Prefer archiving; this is for "remove completely". */
  deleteHabit(id: string): void;
  /** Rewrites `sort` to follow the given order; ids not listed keep their relative order after. */
  reorderHabits(ids: readonly string[], updatedAt: string): void;

  // Logs -------------------------------------------------------------------
  /** Logs (undone ones included) ordered by `createdAt`. */
  listLogs(query?: LogQuery): LogRecord[];
  getLog(id: string): LogRecord | null;
  insertLog(log: LogRecord): void;
  /**
   * Undoes the most recent non-undone log of a habit on a date by setting
   * `undoneAt`. Returns the undone log, or null when there was nothing to undo.
   */
  undoLatestLog(habitId: string, localDate: LocalDate, undoneAt: string): LogRecord | null;
  /**
   * Undoes one log by id (a specific prayer) by setting `undoneAt`. Returns
   * the undone log, or null when it is missing or already undone.
   */
  undoLog(id: string, undoneAt: string): LogRecord | null;
  /** Sets (or clears, with null) `repentedAt` on a log. Returns the updated log, or null if missing. */
  setLogRepented(id: string, repentedAt: string | null): LogRecord | null;

  // Excused periods --------------------------------------------------------
  listExcused(): ExcusedPeriodRecord[];
  insertExcused(period: ExcusedPeriodRecord): void;
  updateExcused(id: string, patch: ExcusedPatch): ExcusedPeriodRecord | null;
  deleteExcused(id: string): void;

  // Jars -------------------------------------------------------------------
  /** All jars, oldest period first. */
  listJars(): JarRecord[];
  getJar(periodKey: string): JarRecord | null;
  /** Inserts or replaces a jar row. */
  upsertJar(jar: JarRecord): void;
  /** Deletes a jar and its cached marble positions. */
  deleteJar(periodKey: string): void;

  // Marble positions -------------------------------------------------------
  /** Replaces every cached position for the jar. The jar row must exist. */
  saveMarblePositions(jarKey: string, positions: readonly MarblePosition[]): void;
  loadMarblePositions(jarKey: string): MarblePosition[];

  // Scheduled notifications ------------------------------------------------
  listScheduledNotifications(): ScheduledNotificationRecord[];
  /** Replaces the whole table (the rolling 7-day window is rebuilt as a set). */
  replaceScheduledNotifications(rows: readonly ScheduledNotificationRecord[]): void;
  insertScheduledNotification(row: ScheduledNotificationRecord): void;
  deleteScheduledNotification(osId: string): void;

  // Whole database ---------------------------------------------------------
  /** A plain JSON-serialisable copy of everything except device-only notification ids. */
  exportAll(exportedAt: string): BackupData;
  /** Replaces all data with the backup, atomically. Validate with `parseBackup` first. */
  importAll(data: BackupData): void;
  /** Deletes every row, then restores the fixed categories and default settings. */
  deleteAll(): void;
}
