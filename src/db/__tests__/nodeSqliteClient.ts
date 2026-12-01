import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * A stand-in for expo-sqlite's SQLiteDatabase backed by Node's built-in
 * `node:sqlite`, implementing just the sync methods that Drizzle's expo driver
 * and our migrations use. Lets the real SQLite repository run in Jest.
 */

interface NodeStatement {
  run(...params: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint };
  all(...params: unknown[]): Record<string, unknown>[];
  columns(): unknown[];
  setReturnArrays(enabled: boolean): void;
}
interface NodeDatabase {
  exec(sql: string): void;
  prepare(sql: string): NodeStatement;
  close(): void;
}

type ProcessWithBuiltins = NodeJS.Process & { getBuiltinModule?: (id: string) => unknown };

/** Loads node:sqlite through process.getBuiltinModule, bypassing Jest's module registry. */
function loadNodeSqlite(): { DatabaseSync: new (path: string) => NodeDatabase } | null {
  try {
    return ((process as ProcessWithBuiltins).getBuiltinModule?.('node:sqlite') as {
      DatabaseSync: new (path: string) => NodeDatabase;
    }) ?? null;
  } catch {
    return null;
  }
}

export const nodeSqliteAvailable = loadNodeSqlite() !== null;

const toParams = (params: unknown[]): unknown[] => {
  const flat = params.length === 1 && Array.isArray(params[0]) ? (params[0] as unknown[]) : params;
  return flat.map((p) => (typeof p === 'boolean' ? (p ? 1 : 0) : p === undefined ? null : p));
};

/** Opens an in-memory database with the same pragmas the app sets. */
export function openNodeSqlite(): SQLiteDatabase {
  const mod = loadNodeSqlite();
  if (!mod) throw new Error('node:sqlite is not available in this Node version');
  const db = new mod.DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');

  const execute = (sql: string, params: unknown[], arrays: boolean) => {
    const stmt = db.prepare(sql);
    const values = toParams(params);
    if (stmt.columns().length === 0) {
      const r = stmt.run(...values);
      return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid), rows: [] as unknown[] };
    }
    stmt.setReturnArrays(arrays);
    const rows = stmt.all(...values).map((r) => (arrays ? [...(r as unknown as unknown[])] : { ...r }));
    return { changes: 0, lastInsertRowId: 0, rows };
  };

  const client = {
    execSync: (source: string) => db.exec(source),
    runSync: (source: string, ...params: unknown[]) => {
      const { changes, lastInsertRowId } = execute(source, params, false);
      return { changes, lastInsertRowId };
    },
    getFirstSync: (source: string, ...params: unknown[]) => execute(source, params, false).rows[0] ?? null,
    getAllSync: (source: string, ...params: unknown[]) => execute(source, params, false).rows,
    withTransactionSync: (task: () => void) => {
      db.exec('BEGIN');
      try {
        task();
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
    prepareSync: (source: string) => {
      const result = (params: unknown[], arrays: boolean) => {
        const r = execute(source, params, arrays);
        return {
          changes: r.changes,
          lastInsertRowId: r.lastInsertRowId,
          getAllSync: () => r.rows,
          getFirstSync: () => r.rows[0] ?? null,
        };
      };
      return {
        executeSync: (...params: unknown[]) => result(params, false),
        executeForRawResultSync: (...params: unknown[]) => result(params, true),
        finalizeSync: () => undefined,
      };
    },
    closeSync: () => db.close(),
  };
  return client as unknown as SQLiteDatabase;
}
