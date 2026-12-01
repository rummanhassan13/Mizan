import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';
import { migrate } from './migrations';
import type { Repository } from './repository';
import { createSqliteRepository } from './sqliteRepo';

/**
 * Opens the app's single SQLite database (native only). Kept apart from the
 * repository so tests never load expo-sqlite.
 */

export const DATABASE_NAME = 'mizan.db';

let database: SQLiteDatabase | null = null;
let repository: Repository | null = null;

/**
 * Opens (once) and migrates the database. Safe to call from the UI and from
 * a headless background task; later calls return the same connection.
 */
export function getDatabase(): SQLiteDatabase {
  if (database) return database;
  const db = openDatabaseSync(DATABASE_NAME);
  db.execSync('PRAGMA journal_mode = WAL;');
  db.execSync('PRAGMA foreign_keys = ON;');
  // Overwrite deleted content so "delete everything" leaves nothing readable behind.
  db.execSync('PRAGMA secure_delete = ON;');
  migrate(db);
  database = db;
  return db;
}

/** The SQLite-backed repository over `getDatabase()`. */
export function getRepository(): Repository {
  repository ??= createSqliteRepository(getDatabase());
  return repository;
}
