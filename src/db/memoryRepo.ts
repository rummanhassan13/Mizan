import type { LocalDate } from '../engine/types';
import { CATEGORY_ROWS } from './categories';
import { SCHEMA_VERSION } from './migrations';
import type { Repository } from './repository';
import { DEFAULT_SETTINGS, mergeSettings } from './settings';
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  type BackupData,
  type ExcusedPeriodRecord,
  type HabitRecord,
  type JarRecord,
  type LogQuery,
  type LogRecord,
  type MarblePosition,
  type ScheduledNotificationRecord,
  type Settings,
} from './types';

/** Deep copy of plain JSON data, so callers never share references with the store. */
const copy = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

const bySort = (a: HabitRecord, b: HabitRecord) =>
  a.sort - b.sort || (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0) || (a.id < b.id ? -1 : 1);

const byJarAge = (a: JarRecord, b: JarRecord) =>
  a.openedAt < b.openedAt ? -1 : a.openedAt > b.openedAt ? 1 : a.periodKey < b.periodKey ? -1 : 1;

/** Drops empty optional fields, as the SQLite repository reads them back. */
function tidyHabit(h: HabitRecord): HabitRecord {
  if (!h.excuseGroup) delete h.excuseGroup;
  if (!h.season) delete h.season;
  if (!h.pastRules?.length) delete h.pastRules;
  if (!h.pauses?.length) delete h.pauses;
  return h;
}

/** Drops an empty `prayer`, as the SQLite repository reads it back. */
function tidyLog(l: LogRecord): LogRecord {
  if (!l.prayer) delete l.prayer;
  return l;
}

function tidyJar(j: JarRecord): JarRecord {
  if (!j.units) delete j.units;
  if (!j.sealSeenAt) delete j.sealSeenAt;
  return j;
}

/**
 * An in-memory Repository with the same behaviour as the SQLite one,
 * including cascades (deleting a habit drops its logs; deleting a jar drops
 * its positions). Used by tests and anywhere no database is available.
 */
export function createMemoryRepository(seed?: BackupData): Repository {
  let settings: Settings = copy(DEFAULT_SETTINGS);
  let habits = new Map<string, HabitRecord>();
  let logs: LogRecord[] = [];
  let excused = new Map<string, ExcusedPeriodRecord>();
  let jars = new Map<string, JarRecord>();
  let positions = new Map<string, MarblePosition[]>();
  let notifications = new Map<string, ScheduledNotificationRecord>();

  const reset = () => {
    settings = copy(DEFAULT_SETTINGS);
    habits = new Map();
    logs = [];
    excused = new Map();
    jars = new Map();
    positions = new Map();
    notifications = new Map();
  };

  const sortedLogs = () =>
    logs
      .map((l, i) => ({ l, i }))
      .sort((a, b) => (a.l.createdAt < b.l.createdAt ? -1 : a.l.createdAt > b.l.createdAt ? 1 : a.i - b.i))
      .map(({ l }) => l);

  const repo: Repository = {
    getSettings: () => copy(settings),
    updateSettings(patch) {
      settings = mergeSettings(settings, patch);
      return copy(settings);
    },

    listCategories: () => copy([...CATEGORY_ROWS]),

    listHabits(opts) {
      const all = [...habits.values()].sort(bySort);
      return copy(opts?.includeArchived === false ? all.filter((h) => !h.archivedOn) : all);
    },
    getHabit: (id) => copy(habits.get(id) ?? null),
    insertHabit(habit) {
      if (habits.has(habit.id)) throw new Error(`Habit ${habit.id} already exists`);
      habits.set(habit.id, tidyHabit(copy(habit)));
    },
    updateHabit(id, patch, updatedAt) {
      const h = habits.get(id);
      if (!h) throw new Error(`Habit ${id} not found`);
      const next: HabitRecord = { ...h, ...copy(patch), updatedAt };
      for (const k of ['excuseGroup', 'season', 'pastRules', 'pauses'] as const) {
        if (k in patch && patch[k] === undefined) delete next[k];
      }
      habits.set(id, tidyHabit(next));
      return copy(next);
    },
    deleteHabit(id) {
      habits.delete(id);
      logs = logs.filter((l) => l.habitId !== id);
    },
    reorderHabits(ids, updatedAt) {
      const listed = ids.filter((id) => habits.has(id));
      const rest = [...habits.values()].sort(bySort).filter((h) => !listed.includes(h.id));
      [...listed.map((id) => habits.get(id)!), ...rest].forEach((h, i) => {
        if (h.sort !== i) habits.set(h.id, { ...h, sort: i, updatedAt });
      });
    },

    listLogs(query?: LogQuery) {
      return copy(
        sortedLogs().filter(
          (l) =>
            (!query?.habitId || l.habitId === query.habitId) &&
            (!query?.from || l.localDate >= query.from) &&
            (!query?.to || l.localDate <= query.to),
        ),
      );
    },
    getLog: (id) => copy(logs.find((l) => l.id === id) ?? null),
    insertLog(log) {
      if (!habits.has(log.habitId)) throw new Error(`Habit ${log.habitId} not found`);
      if (logs.some((l) => l.id === log.id)) throw new Error(`Log ${log.id} already exists`);
      logs.push(tidyLog(copy(log)));
    },
    undoLatestLog(habitId: string, localDate: LocalDate, undoneAt: string) {
      const candidates = sortedLogs().filter(
        (l) => l.habitId === habitId && l.localDate === localDate && !l.undoneAt,
      );
      const latest = candidates[candidates.length - 1];
      if (!latest) return null;
      latest.undoneAt = undoneAt;
      return copy(latest);
    },
    undoLog(id, undoneAt) {
      const l = logs.find((x) => x.id === id);
      if (!l || l.undoneAt) return null;
      l.undoneAt = undoneAt;
      return copy(l);
    },
    setLogRepented(id, repentedAt) {
      const l = logs.find((x) => x.id === id);
      if (!l) return null;
      l.repentedAt = repentedAt;
      return copy(l);
    },

    listExcused: () =>
      copy([...excused.values()].sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : a.createdAt < b.createdAt ? -1 : 1))),
    insertExcused(period) {
      excused.set(period.id, copy(period));
    },
    updateExcused(id, patch) {
      const p = excused.get(id);
      if (!p) return null;
      const next = { ...p, ...copy(patch) };
      excused.set(id, next);
      return copy(next);
    },
    deleteExcused(id) {
      excused.delete(id);
    },

    listJars: () => copy([...jars.values()].sort(byJarAge)),
    getJar: (key) => copy(jars.get(key) ?? null),
    upsertJar(jar) {
      jars.set(jar.periodKey, tidyJar(copy(jar)));
    },
    deleteJar(key) {
      jars.delete(key);
      positions.delete(key);
    },

    saveMarblePositions(jarKey, list) {
      if (!jars.has(jarKey)) throw new Error(`Jar ${jarKey} not found`);
      const unique = new Map(list.map((p) => [p.marbleId, copy(p)]));
      positions.set(jarKey, [...unique.values()]);
    },
    loadMarblePositions: (jarKey) =>
      copy([...(positions.get(jarKey) ?? [])].sort((a, b) => (a.marbleId < b.marbleId ? -1 : 1))),

    listScheduledNotifications: () =>
      copy([...notifications.values()].sort((a, b) => (a.fireAt < b.fireAt ? -1 : a.fireAt > b.fireAt ? 1 : 0))),
    replaceScheduledNotifications(rows) {
      notifications = new Map(rows.map((r) => [r.osId, copy(r)]));
    },
    insertScheduledNotification(row) {
      notifications.set(row.osId, copy(row));
    },
    deleteScheduledNotification(osId) {
      notifications.delete(osId);
    },

    exportAll(exportedAt) {
      return {
        format: BACKUP_FORMAT,
        version: BACKUP_VERSION,
        schemaVersion: SCHEMA_VERSION,
        exportedAt,
        settings: repo.getSettings(),
        habits: repo.listHabits(),
        logs: repo.listLogs(),
        excusedPeriods: repo.listExcused(),
        jars: repo.listJars(),
        marblePositions: repo
          .listJars()
          .flatMap((j) => repo.loadMarblePositions(j.periodKey).map((p) => ({ jarKey: j.periodKey, ...p }))),
      };
    },
    importAll(data) {
      const snapshot = repo.exportAll('');
      const savedNotifications = notifications;
      try {
        reset();
        notifications = savedNotifications;
        settings = mergeSettings(DEFAULT_SETTINGS, data.settings);
        data.habits.forEach((h) => repo.insertHabit(h));
        data.logs.forEach((l) => repo.insertLog(l));
        data.excusedPeriods.forEach((p) => repo.insertExcused(p));
        data.jars.forEach((j) => repo.upsertJar(j));
        const grouped = new Map<string, MarblePosition[]>();
        for (const { jarKey, ...p } of data.marblePositions) {
          grouped.set(jarKey, [...(grouped.get(jarKey) ?? []), p]);
        }
        grouped.forEach((list, key) => repo.saveMarblePositions(key, list));
      } catch (err) {
        reset();
        notifications = savedNotifications;
        repo.importAll(snapshot);
        throw err;
      }
    },
    deleteAll() {
      reset();
    },
  };

  if (seed) repo.importAll(seed);
  return repo;
}
