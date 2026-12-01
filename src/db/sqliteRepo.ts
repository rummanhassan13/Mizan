import { and, asc, desc, eq, gte, isNull, lte, sql, type SQL } from 'drizzle-orm';
import { drizzle, type ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite/driver';
import type { SQLiteDatabase } from 'expo-sqlite';
import type { LocalDate } from '../engine/types';
import { CATEGORY_ROWS } from './categories';
import { SCHEMA_VERSION } from './migrations';
import type { Repository } from './repository';
import * as t from './schema';
import { DEFAULT_SETTINGS, mergeSettings, settingsFromStored } from './settings';
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  type BackupData,
  type ExcusedPeriodRecord,
  type HabitUpdate,
  type HabitRecord,
  type JarRecord,
  type LogRecord,
  type MarblePosition,
  type ScheduledNotificationRecord,
  type Settings,
} from './types';

/**
 * The Repository on expo-sqlite through Drizzle's sync driver.
 *
 * Only `import type` from expo-sqlite appears here, so this module can be
 * tested in Node with any client that implements the same sync methods.
 * The database must already be migrated (see `client.ts`).
 */

type Db = ExpoSQLiteDatabase<typeof t.schema>;
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
/** Either the database or an open transaction on it. */
type Conn = Db | Tx;
type HabitRow = typeof t.habits.$inferSelect;
type LogRow = typeof t.logs.$inferSelect;
type JarRow = typeof t.jars.$inferSelect;
type ExcusedRow = typeof t.excusedPeriods.$inferSelect;

/** Rows per multi-row INSERT; keeps well under SQLite's bound-variable limit. */
const CHUNK = 400;

function chunks<T>(rows: readonly T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += CHUNK) out.push(rows.slice(i, i + CHUNK));
  return out;
}

const habitFromRow = (r: HabitRow): HabitRecord => {
  const h: HabitRecord = {
    id: r.id,
    categoryKey: r.categoryKey,
    kind: r.kind,
    name: r.name,
    niyyah: r.niyyah,
    schedule: r.schedule,
    targetCount: r.targetCount,
    unit: r.unit,
    marblePerUnit: r.marblePerUnit,
    shade: r.shade,
    reminders: r.reminders ?? [],
    isPreset: r.isPreset,
    presetKey: r.presetKey,
    createdOn: r.createdOn,
    archivedOn: r.archivedOn,
    sort: r.sort,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
  if (r.excuseGroup) h.excuseGroup = r.excuseGroup;
  if (r.season) h.season = r.season;
  if (r.pastRules?.length) h.pastRules = r.pastRules;
  if (r.pauses?.length) h.pauses = r.pauses;
  return h;
};

const habitToRow = (h: HabitRecord): HabitRow => ({
  id: h.id,
  categoryKey: h.categoryKey,
  name: h.name,
  niyyah: h.niyyah,
  kind: h.kind,
  schedule: h.schedule,
  targetCount: h.targetCount,
  unit: h.unit,
  marblePerUnit: h.marblePerUnit,
  excuseGroup: h.excuseGroup ?? null,
  shade: h.shade,
  reminders: h.reminders,
  isPreset: h.isPreset,
  presetKey: h.presetKey,
  createdOn: h.createdOn,
  archivedOn: h.archivedOn,
  sort: h.sort,
  createdAt: h.createdAt,
  updatedAt: h.updatedAt,
  season: h.season ?? null,
  pastRules: h.pastRules ?? [],
  pauses: h.pauses ?? [],
});

/** A stored log; `prayer` is left out when NULL, as the memory repository keeps it. */
const logFromRow = (r: LogRow): LogRecord => {
  const { prayer, ...rest } = r;
  return prayer ? { ...rest, prayer } : rest;
};

/** The row for a log: `prayer` is NULL unless set. */
const logToRow = (l: LogRecord): typeof t.logs.$inferInsert => ({
  id: l.id,
  habitId: l.habitId,
  localDate: l.localDate,
  hijriDate: l.hijriDate,
  type: l.type,
  count: l.count,
  createdAt: l.createdAt,
  undoneAt: l.undoneAt ?? null,
  repentedAt: l.repentedAt ?? null,
  prayer: l.prayer ?? null,
});

const jarFromRow = (r: JarRow): JarRecord => {
  const { units, sealSeenAt, ...rest } = r;
  const j: JarRecord = { ...rest, summary: r.summary ?? null };
  if (units) j.units = units;
  if (sealSeenAt) j.sealSeenAt = sealSeenAt;
  return j;
};

const jarToRow = (j: JarRecord): JarRow => ({
  periodKey: j.periodKey,
  periodType: j.periodType,
  label: j.label,
  openedAt: j.openedAt,
  sealedAt: j.sealedAt,
  summary: j.summary,
  units: j.units ?? null,
  sealSeenAt: j.sealSeenAt ?? null,
});

const excusedFromRow = (r: ExcusedRow): ExcusedPeriodRecord => ({
  id: r.id,
  start: r.startDate,
  end: r.endDate,
  scope: r.scope,
  reason: r.reason,
  createdAt: r.createdAt,
});

const excusedToRow = (p: ExcusedPeriodRecord): ExcusedRow => ({
  id: p.id,
  startDate: p.start,
  endDate: p.end,
  scope: p.scope,
  reason: p.reason,
  createdAt: p.createdAt,
});

/** Builds a Repository over an open, migrated expo-sqlite database. */
export function createSqliteRepository(client: SQLiteDatabase): Repository {
  const db: Db = drizzle(client, { schema: t.schema });

  const readSettings = (d: Conn = db): Settings => {
    const rows = d.select().from(t.settings).all();
    const stored: Record<string, unknown> = {};
    for (const r of rows) {
      try {
        stored[r.key] = JSON.parse(r.value);
      } catch {
        // A corrupt value falls back to its default.
      }
    }
    return settingsFromStored(stored);
  };

  const writeSettings = (d: Conn, next: Settings, prev?: Settings) => {
    for (const [key, value] of Object.entries(next)) {
      const json = JSON.stringify(value);
      if (prev && JSON.stringify((prev as unknown as Record<string, unknown>)[key]) === json) continue;
      d.insert(t.settings)
        .values({ key, value: json })
        .onConflictDoUpdate({ target: t.settings.key, set: { value: json } })
        .run();
    }
  };

  const getHabit = (id: string) => {
    const r = db.select().from(t.habits).where(eq(t.habits.id, id)).get();
    return r ? habitFromRow(r) : null;
  };

  const getLog = (id: string) => {
    const r = db.select().from(t.logs).where(eq(t.logs.id, id)).get();
    return r ? logFromRow(r) : null;
  };

  const loadPositions = (jarKey: string): MarblePosition[] =>
    db
      .select({ marbleId: t.marbles.marbleId, x: t.marbles.x, y: t.marbles.y, angle: t.marbles.angle })
      .from(t.marbles)
      .where(eq(t.marbles.jarKey, jarKey))
      .orderBy(asc(t.marbles.marbleId))
      .all();

  const listJars = () =>
    db.select().from(t.jars).orderBy(asc(t.jars.openedAt), asc(t.jars.periodKey)).all().map(jarFromRow);

  /** Deletes all user data (not categories); scheduled notifications optionally kept. */
  const wipe = (tx: Conn, keepNotifications: boolean) => {
    tx.delete(t.marbles).run();
    tx.delete(t.jars).run();
    tx.delete(t.logs).run();
    tx.delete(t.habits).run();
    tx.delete(t.excusedPeriods).run();
    tx.delete(t.settings).run();
    if (!keepNotifications) tx.delete(t.scheduledNotifications).run();
  };

  const repo: Repository = {
    getSettings: () => readSettings(),
    updateSettings(patch) {
      return db.transaction((tx) => {
        const prev = readSettings(tx);
        const next = mergeSettings(prev, patch);
        writeSettings(tx, next, prev);
        return next;
      });
    },

    listCategories: () =>
      db
        .select()
        .from(t.categories)
        .orderBy(asc(t.categories.sort))
        .all()
        .map((c) => ({ ...c })),

    listHabits(opts) {
      const q = db.select().from(t.habits);
      const rows = (opts?.includeArchived === false ? q.where(isNull(t.habits.archivedOn)) : q)
        .orderBy(asc(t.habits.sort), asc(t.habits.createdAt), asc(t.habits.id))
        .all();
      return rows.map(habitFromRow);
    },
    getHabit,
    insertHabit(habit) {
      db.insert(t.habits).values(habitToRow(habit)).run();
    },
    updateHabit(id, patch: HabitUpdate, updatedAt) {
      const current = getHabit(id);
      if (!current) throw new Error(`Habit ${id} not found`);
      const next: HabitRecord = { ...current, ...patch, updatedAt };
      if ('excuseGroup' in patch && !patch.excuseGroup) delete next.excuseGroup;
      // Read back exactly as stored: empty history and no season are left out.
      if (!next.season) delete next.season;
      if (!next.pastRules?.length) delete next.pastRules;
      if (!next.pauses?.length) delete next.pauses;
      db.update(t.habits).set(habitToRow(next)).where(eq(t.habits.id, id)).run();
      return next;
    },
    deleteHabit(id) {
      db.transaction((tx) => {
        tx.delete(t.logs).where(eq(t.logs.habitId, id)).run();
        tx.delete(t.habits).where(eq(t.habits.id, id)).run();
      });
    },
    reorderHabits(ids, updatedAt) {
      db.transaction((tx) => {
        const all = tx
          .select({ id: t.habits.id, sort: t.habits.sort })
          .from(t.habits)
          .orderBy(asc(t.habits.sort), asc(t.habits.createdAt), asc(t.habits.id))
          .all();
        const known = new Set(all.map((h) => h.id));
        const listed = ids.filter((id) => known.has(id));
        const order = [...listed, ...all.map((h) => h.id).filter((id) => !listed.includes(id))];
        const current = new Map(all.map((h) => [h.id, h.sort]));
        order.forEach((id, i) => {
          if (current.get(id) === i) return;
          tx.update(t.habits).set({ sort: i, updatedAt }).where(eq(t.habits.id, id)).run();
        });
      });
    },

    listLogs(query) {
      const where: SQL[] = [];
      if (query?.habitId) where.push(eq(t.logs.habitId, query.habitId));
      if (query?.from) where.push(gte(t.logs.localDate, query.from));
      if (query?.to) where.push(lte(t.logs.localDate, query.to));
      return db
        .select()
        .from(t.logs)
        .where(where.length ? and(...where) : undefined)
        .orderBy(asc(t.logs.createdAt), sql`rowid`)
        .all()
        .map(logFromRow);
    },
    getLog,
    insertLog(log) {
      db.insert(t.logs).values(logToRow(log)).run();
    },
    undoLatestLog(habitId: string, localDate: LocalDate, undoneAt: string) {
      return db.transaction((tx) => {
        const latest = tx
          .select()
          .from(t.logs)
          .where(and(eq(t.logs.habitId, habitId), eq(t.logs.localDate, localDate), isNull(t.logs.undoneAt)))
          .orderBy(desc(t.logs.createdAt), sql`rowid desc`)
          .limit(1)
          .get();
        if (!latest) return null;
        tx.update(t.logs).set({ undoneAt }).where(eq(t.logs.id, latest.id)).run();
        return logFromRow({ ...latest, undoneAt });
      });
    },
    undoLog(id, undoneAt) {
      const res = db
        .update(t.logs)
        .set({ undoneAt })
        .where(and(eq(t.logs.id, id), isNull(t.logs.undoneAt)))
        .run();
      return res.changes ? getLog(id) : null;
    },
    setLogRepented(id, repentedAt) {
      const res = db.update(t.logs).set({ repentedAt }).where(eq(t.logs.id, id)).run();
      return res.changes ? getLog(id) : null;
    },

    listExcused: () =>
      db
        .select()
        .from(t.excusedPeriods)
        .orderBy(asc(t.excusedPeriods.startDate), asc(t.excusedPeriods.createdAt))
        .all()
        .map(excusedFromRow),
    insertExcused(period) {
      db.insert(t.excusedPeriods).values(excusedToRow(period)).run();
    },
    updateExcused(id, patch) {
      const r = db.select().from(t.excusedPeriods).where(eq(t.excusedPeriods.id, id)).get();
      if (!r) return null;
      const next = { ...excusedFromRow(r), ...patch };
      db.update(t.excusedPeriods).set(excusedToRow(next)).where(eq(t.excusedPeriods.id, id)).run();
      return next;
    },
    deleteExcused(id) {
      db.delete(t.excusedPeriods).where(eq(t.excusedPeriods.id, id)).run();
    },

    listJars,
    getJar(key) {
      const r = db.select().from(t.jars).where(eq(t.jars.periodKey, key)).get();
      return r ? jarFromRow(r) : null;
    },
    upsertJar(jar) {
      const row = jarToRow(jar);
      const { periodKey: _key, ...set } = row;
      db.insert(t.jars).values(row).onConflictDoUpdate({ target: t.jars.periodKey, set }).run();
    },
    deleteJar(key) {
      db.transaction((tx) => {
        tx.delete(t.marbles).where(eq(t.marbles.jarKey, key)).run();
        tx.delete(t.jars).where(eq(t.jars.periodKey, key)).run();
      });
    },

    saveMarblePositions(jarKey, list) {
      db.transaction((tx) => {
        const exists = tx.select({ k: t.jars.periodKey }).from(t.jars).where(eq(t.jars.periodKey, jarKey)).get();
        if (!exists) throw new Error(`Jar ${jarKey} not found`);
        tx.delete(t.marbles).where(eq(t.marbles.jarKey, jarKey)).run();
        const unique = new Map(list.map((p) => [p.marbleId, p]));
        for (const part of chunks([...unique.values()])) {
          tx.insert(t.marbles)
            .values(part.map((p) => ({ jarKey, marbleId: p.marbleId, x: p.x, y: p.y, angle: p.angle ?? 0 })))
            .run();
        }
      });
    },
    loadMarblePositions: loadPositions,

    listScheduledNotifications: () =>
      db
        .select()
        .from(t.scheduledNotifications)
        .orderBy(asc(t.scheduledNotifications.fireAt))
        .all()
        .map((r): ScheduledNotificationRecord => ({ ...r })),
    replaceScheduledNotifications(rows) {
      db.transaction((tx) => {
        tx.delete(t.scheduledNotifications).run();
        const unique = new Map(rows.map((r) => [r.osId, r]));
        for (const part of chunks([...unique.values()])) {
          tx.insert(t.scheduledNotifications).values(part.map((r) => ({ ...r }))).run();
        }
      });
    },
    insertScheduledNotification(row) {
      db.insert(t.scheduledNotifications)
        .values({ ...row })
        .onConflictDoUpdate({
          target: t.scheduledNotifications.osId,
          set: { kind: row.kind, ref: row.ref, fireAt: row.fireAt },
        })
        .run();
    },
    deleteScheduledNotification(osId) {
      db.delete(t.scheduledNotifications).where(eq(t.scheduledNotifications.osId, osId)).run();
    },

    exportAll(exportedAt): BackupData {
      const jars = listJars();
      const positions = db.select().from(t.marbles).orderBy(asc(t.marbles.jarKey), asc(t.marbles.marbleId)).all();
      return {
        format: BACKUP_FORMAT,
        version: BACKUP_VERSION,
        schemaVersion: SCHEMA_VERSION,
        exportedAt,
        settings: readSettings(),
        habits: repo.listHabits(),
        logs: repo.listLogs(),
        excusedPeriods: repo.listExcused(),
        jars,
        marblePositions: positions.map((p) => ({ ...p })),
      };
    },
    importAll(data) {
      db.transaction((tx) => {
        wipe(tx, true);
        writeSettings(tx, mergeSettings(DEFAULT_SETTINGS, data.settings));
        for (const part of chunks(data.habits)) tx.insert(t.habits).values(part.map(habitToRow)).run();
        for (const part of chunks(data.logs)) tx.insert(t.logs).values(part.map(logToRow)).run();
        for (const part of chunks(data.excusedPeriods)) {
          tx.insert(t.excusedPeriods).values(part.map(excusedToRow)).run();
        }
        for (const part of chunks(data.jars)) tx.insert(t.jars).values(part.map(jarToRow)).run();
        const jarKeys = new Set(data.jars.map((j) => j.periodKey));
        const unique = new Map(
          data.marblePositions.filter((p) => jarKeys.has(p.jarKey)).map((p) => [`${p.jarKey}|${p.marbleId}`, p]),
        );
        for (const part of chunks([...unique.values()])) {
          tx.insert(t.marbles)
            .values(part.map((p) => ({ jarKey: p.jarKey, marbleId: p.marbleId, x: p.x, y: p.y, angle: p.angle ?? 0 })))
            .run();
        }
      });
    },
    deleteAll() {
      db.transaction((tx) => {
        wipe(tx, false);
        for (const c of CATEGORY_ROWS) {
          tx.insert(t.categories).values({ ...c }).onConflictDoNothing().run();
        }
      });
      // Reclaim pages so deleted rows don't linger in the file.
      client.execSync('VACUUM');
    },
  };

  return repo;
}
