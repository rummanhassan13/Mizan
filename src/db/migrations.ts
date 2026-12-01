import { CATEGORY_ROWS } from './categories';

/**
 * Hand-written, append-only schema migrations, versioned with
 * `PRAGMA user_version`. Never edit a shipped migration: add a new one.
 *
 * The `content_items` table belongs to the content module, which manages it
 * with `CREATE TABLE IF NOT EXISTS`; `user_version` is owned by this file.
 */

export interface Migration {
  version: number;
  sql: string;
}

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;

const seedCategories = CATEGORY_ROWS.map(
  (c) =>
    `INSERT OR IGNORE INTO categories (key, name, colour_family, sort) VALUES (${q(c.key)}, ${q(c.name)}, ${q(c.colourFamily)}, ${c.sort});`,
).join('\n');

export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    sql: `
CREATE TABLE settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);

CREATE TABLE categories (
  key TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  colour_family TEXT NOT NULL,
  sort INTEGER NOT NULL
);

CREATE TABLE habits (
  id TEXT PRIMARY KEY NOT NULL,
  category_key TEXT NOT NULL REFERENCES categories(key),
  name TEXT NOT NULL,
  niyyah TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL CHECK (kind IN ('good', 'bad')),
  schedule TEXT NOT NULL,
  target_count INTEGER NOT NULL DEFAULT 1,
  unit TEXT,
  marble_per_unit INTEGER NOT NULL DEFAULT 0,
  excuse_group TEXT CHECK (excuse_group IS NULL OR excuse_group = 'salah_fasting'),
  shade INTEGER NOT NULL DEFAULT 0,
  reminders TEXT NOT NULL DEFAULT '[]',
  is_preset INTEGER NOT NULL DEFAULT 0,
  preset_key TEXT,
  created_on TEXT NOT NULL,
  archived_on TEXT,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX habits_sort ON habits (sort);

CREATE TABLE logs (
  id TEXT PRIMARY KEY NOT NULL,
  habit_id TEXT NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
  local_date TEXT NOT NULL,
  hijri_date TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('done', 'intended', 'resisted', 'slipped')),
  count INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  undone_at TEXT,
  repented_at TEXT
);
CREATE INDEX logs_habit_date ON logs (habit_id, local_date);
CREATE INDEX logs_date ON logs (local_date);

CREATE TABLE jars (
  period_key TEXT PRIMARY KEY NOT NULL,
  period_type TEXT NOT NULL CHECK (period_type IN ('gregorian', 'hijri')),
  label TEXT NOT NULL,
  opened_at TEXT NOT NULL,
  sealed_at TEXT,
  summary TEXT
);

CREATE TABLE marbles (
  jar_key TEXT NOT NULL REFERENCES jars(period_key) ON DELETE CASCADE,
  marble_id TEXT NOT NULL,
  x REAL NOT NULL,
  y REAL NOT NULL,
  angle REAL NOT NULL DEFAULT 0,
  PRIMARY KEY (jar_key, marble_id)
) WITHOUT ROWID;

CREATE TABLE excused_periods (
  id TEXT PRIMARY KEY NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT,
  scope TEXT NOT NULL CHECK (scope IN ('all', 'salah_fasting')),
  reason TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE scheduled_notifications (
  os_id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL,
  ref TEXT,
  fire_at TEXT NOT NULL
);
CREATE INDEX scheduled_notifications_fire_at ON scheduled_notifications (fire_at);

${seedCategories}
`,
  },
  {
    // Habit history (rules before each edit, archived stretches, seasons),
    // frozen daily capacity per jar, and the seal ceremony flag.
    version: 2,
    sql: `
ALTER TABLE habits ADD COLUMN season TEXT CHECK (season IS NULL OR season = 'ramadan');
ALTER TABLE habits ADD COLUMN past_rules TEXT NOT NULL DEFAULT '[]';
ALTER TABLE habits ADD COLUMN pauses TEXT NOT NULL DEFAULT '[]';
UPDATE habits SET season = 'ramadan' WHERE preset_key IN ('ramadan_fast', 'taraweeh', 'daily_juz');

ALTER TABLE jars ADD COLUMN units TEXT;
ALTER TABLE jars ADD COLUMN seal_seen_at TEXT;
UPDATE jars SET seal_seen_at = sealed_at WHERE sealed_at IS NOT NULL;
`,
  },
  {
    // Per-prayer salah logging: which prayer a log was for. Older logs keep
    // NULL and are counted in order from Fajr.
    version: 3,
    sql: `
ALTER TABLE logs ADD COLUMN prayer TEXT CHECK (prayer IS NULL OR prayer IN ('fajr', 'dhuhr', 'asr', 'maghrib', 'isha'));
`,
  },
];

/** The schema version a fully migrated database has. */
export const SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

/** The subset of expo-sqlite's SQLiteDatabase that migrations need. */
export interface MigrationClient {
  execSync(source: string): void;
  getFirstSync<T>(source: string): T | null;
}

/**
 * Brings the database up to SCHEMA_VERSION. Each pending migration runs in
 * its own transaction together with its `user_version` bump, so a crash
 * mid-way leaves the database at the last complete version.
 * Returns the version the database was at before migrating.
 */
export function migrate(client: MigrationClient, migrations: readonly Migration[] = MIGRATIONS): number {
  const from = client.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
  const latest = migrations.length ? migrations[migrations.length - 1].version : 0;
  if (from > latest) {
    throw new Error(
      `Database schema v${from} is newer than this app understands (v${latest}). Update the app.`,
    );
  }
  for (const m of migrations) {
    if (m.version <= from) continue;
    client.execSync('BEGIN');
    try {
      client.execSync(m.sql);
      client.execSync(`PRAGMA user_version = ${m.version}`);
      client.execSync('COMMIT');
    } catch (err) {
      client.execSync('ROLLBACK');
      throw err;
    }
  }
  return from;
}
