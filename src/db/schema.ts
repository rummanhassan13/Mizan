import { index, integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import type { MonthSummary } from '../engine/summary';
import type {
  CategoryKey,
  FrozenUnits,
  HabitKind,
  HabitPause,
  HabitSeason,
  LogType,
  PastRules,
  SalahPrayer,
  Schedule,
} from '../engine/types';
import type { HabitReminder, MonthMode } from './types';

/**
 * Drizzle table definitions. They mirror the hand-written SQL in
 * `migrations.ts` exactly; a test checks the two agree. Column names are
 * snake_case in SQL and camelCase in TypeScript.
 */

/** Key/value settings: each top-level setting is one row holding JSON. */
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

export const categories = sqliteTable('categories', {
  key: text('key').$type<CategoryKey>().primaryKey(),
  name: text('name').notNull(),
  colourFamily: text('colour_family').notNull(),
  sort: integer('sort').notNull(),
});

export const habits = sqliteTable(
  'habits',
  {
    id: text('id').primaryKey(),
    categoryKey: text('category_key').$type<CategoryKey>().notNull(),
    name: text('name').notNull(),
    niyyah: text('niyyah').notNull().default(''),
    kind: text('kind').$type<HabitKind>().notNull(),
    schedule: text('schedule', { mode: 'json' }).$type<Schedule>().notNull(),
    targetCount: integer('target_count').notNull().default(1),
    unit: text('unit'),
    marblePerUnit: integer('marble_per_unit', { mode: 'boolean' }).notNull().default(false),
    excuseGroup: text('excuse_group').$type<'salah_fasting'>(),
    shade: integer('shade').notNull().default(0),
    reminders: text('reminders', { mode: 'json' }).$type<HabitReminder[]>().notNull(),
    isPreset: integer('is_preset', { mode: 'boolean' }).notNull().default(false),
    presetKey: text('preset_key'),
    createdOn: text('created_on').notNull(),
    archivedOn: text('archived_on'),
    sort: integer('sort').notNull().default(0),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    season: text('season').$type<HabitSeason>(),
    pastRules: text('past_rules', { mode: 'json' }).$type<PastRules[]>().notNull(),
    pauses: text('pauses', { mode: 'json' }).$type<HabitPause[]>().notNull(),
  },
  (t) => [index('habits_sort').on(t.sort)],
);

export const logs = sqliteTable(
  'logs',
  {
    id: text('id').primaryKey(),
    habitId: text('habit_id').notNull(),
    localDate: text('local_date').notNull(),
    hijriDate: text('hijri_date').notNull(),
    type: text('type').$type<LogType>().notNull(),
    count: integer('count').notNull().default(1),
    createdAt: text('created_at').notNull(),
    undoneAt: text('undone_at'),
    repentedAt: text('repented_at'),
    /** Which prayer a salah log was for (schema v3); NULL on older logs and other habits. */
    prayer: text('prayer').$type<SalahPrayer>(),
  },
  (t) => [index('logs_habit_date').on(t.habitId, t.localDate), index('logs_date').on(t.localDate)],
);

export const jars = sqliteTable('jars', {
  periodKey: text('period_key').primaryKey(),
  periodType: text('period_type').$type<MonthMode>().notNull(),
  label: text('label').notNull(),
  openedAt: text('opened_at').notNull(),
  sealedAt: text('sealed_at'),
  summary: text('summary', { mode: 'json' }).$type<MonthSummary>(),
  units: text('units', { mode: 'json' }).$type<FrozenUnits>(),
  sealSeenAt: text('seal_seen_at'),
});

/** Cached marble positions per jar. Marbles themselves are always rebuilt from logs. */
export const marbles = sqliteTable(
  'marbles',
  {
    jarKey: text('jar_key').notNull(),
    marbleId: text('marble_id').notNull(),
    x: real('x').notNull(),
    y: real('y').notNull(),
    angle: real('angle').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.jarKey, t.marbleId] })],
);

export const excusedPeriods = sqliteTable('excused_periods', {
  id: text('id').primaryKey(),
  startDate: text('start_date').notNull(),
  endDate: text('end_date'),
  scope: text('scope').$type<'all' | 'salah_fasting'>().notNull(),
  reason: text('reason'),
  createdAt: text('created_at').notNull(),
});

export const scheduledNotifications = sqliteTable(
  'scheduled_notifications',
  {
    osId: text('os_id').primaryKey(),
    kind: text('kind').notNull(),
    ref: text('ref'),
    fireAt: text('fire_at').notNull(),
  },
  (t) => [index('scheduled_notifications_fire_at').on(t.fireAt)],
);

export const schema = {
  settings,
  categories,
  habits,
  logs,
  jars,
  marbles,
  excusedPeriods,
  scheduledNotifications,
};
