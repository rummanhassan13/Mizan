import type { CategoryKey, FrozenUnits, HabitPause, LogType, PastRules, Schedule } from '../engine/types';
import { PRAYERS, type PrayerName } from '../prayer/times';
import { settingsFromStored } from './settings';
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  type BackupData,
  type ExcusedPeriodRecord,
  type HabitRecord,
  type HabitReminder,
  type JarRecord,
  type LogRecord,
  type MarblePosition,
} from './types';

/**
 * Validates and normalises an unknown value (parsed JSON from a decrypted
 * backup file) into BackupData. Anything malformed throws a BackupError with
 * a path to the bad field, so a broken file never half-imports.
 */

export class BackupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupError';
  }
}

const CATEGORY_KEYS: readonly CategoryKey[] = ['huquq_allah', 'huquq_ibad', 'body', 'ilm'];
const LOG_TYPES: readonly LogType[] = ['done', 'intended', 'resisted', 'slipped'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

type Obj = Record<string, unknown>;

const fail = (path: string, what: string): never => {
  throw new BackupError(`Backup field ${path} ${what}`);
};
const obj = (v: unknown, path: string): Obj =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : fail(path, 'must be an object');
const arr = (v: unknown, path: string): unknown[] => (Array.isArray(v) ? v : fail(path, 'must be a list'));
const str = (v: unknown, path: string): string => (typeof v === 'string' ? v : fail(path, 'must be text'));
const optStr = (v: unknown, path: string): string | null => (v == null ? null : str(v, path));
const num = (v: unknown, path: string): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : fail(path, 'must be a number');
const bool = (v: unknown, path: string, fallback?: boolean): boolean =>
  typeof v === 'boolean' ? v : v == null && fallback !== undefined ? fallback : fail(path, 'must be true or false');
const date = (v: unknown, path: string): string => {
  const s = str(v, path);
  return DATE.test(s) ? s : fail(path, 'must be a YYYY-MM-DD date');
};
const optDate = (v: unknown, path: string): string | null => (v == null ? null : date(v, path));
const oneOf = <T extends string>(v: unknown, options: readonly T[], path: string): T =>
  options.includes(v as T) ? (v as T) : fail(path, `must be one of ${options.join(', ')}`);

function schedule(v: unknown, path: string): Schedule {
  const o = obj(v, path);
  switch (o.type) {
    case 'daily':
      return { type: 'daily' };
    case 'weekdays': {
      const days = arr(o.days, `${path}.days`).map((d, i) => {
        const n = num(d, `${path}.days[${i}]`);
        return Number.isInteger(n) && n >= 0 && n <= 6 ? n : fail(`${path}.days[${i}]`, 'must be 0–6');
      });
      return { type: 'weekdays', days };
    }
    case 'sunnah':
      return { type: 'sunnah', rule: oneOf(o.rule, ['mon_thu', 'white_days'] as const, `${path}.rule`) };
    default:
      return fail(`${path}.type`, 'is not a known schedule');
  }
}

function pastRules(v: unknown, path: string): PastRules[] {
  const out = arr(v, path).map((x, i) => {
    const p = `${path}[${i}]`;
    const o = obj(x, p);
    const r: PastRules = {
      until: date(o.until, `${p}.until`),
      schedule: schedule(o.schedule, `${p}.schedule`),
      targetCount: Math.max(1, Math.round(num(o.targetCount ?? 1, `${p}.targetCount`))),
      marblePerUnit: bool(o.marblePerUnit, `${p}.marblePerUnit`, false),
    };
    return r;
  });
  out.forEach((r, i) => {
    if (i > 0 && r.until <= out[i - 1].until) fail(`${path}[${i}].until`, 'must come after the one before');
  });
  return out;
}

function pauses(v: unknown, path: string): HabitPause[] {
  return arr(v, path).map((x, i) => {
    const p = `${path}[${i}]`;
    const o = obj(x, p);
    const from = date(o.from, `${p}.from`);
    const to = date(o.to, `${p}.to`);
    return to > from ? { from, to } : fail(`${p}.to`, 'must come after from');
  });
}

/** Frozen capacity is derived data: keep the well-formed days and drop anything else. */
function units(v: unknown): FrozenUnits | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const out: FrozenUnits = {};
  for (const [d, f] of Object.entries(v as Obj)) {
    if (!DATE.test(d) || !f || typeof f !== 'object') continue;
    const { unit, volume } = f as Obj;
    if (typeof unit === 'number' && Number.isFinite(unit) && typeof volume === 'number' && Number.isFinite(volume)) {
      out[d] = { unit, volume };
    }
  }
  return Object.keys(out).length ? out : null;
}

function reminder(v: unknown, path: string): HabitReminder {
  const o = obj(v, path);
  if (o.kind === 'clock') return { kind: 'clock', time: str(o.time, `${path}.time`) };
  if (o.kind === 'prayer') {
    return {
      kind: 'prayer',
      prayer: oneOf<PrayerName>(o.prayer, PRAYERS, `${path}.prayer`),
      offsetMin: num(o.offsetMin ?? 0, `${path}.offsetMin`),
    };
  }
  return fail(`${path}.kind`, 'is not a known reminder');
}

function habit(v: unknown, i: number): HabitRecord {
  const p = `habits[${i}]`;
  const o = obj(v, p);
  const createdAt = str(o.createdAt, `${p}.createdAt`);
  const h: HabitRecord = {
    id: str(o.id, `${p}.id`),
    categoryKey: oneOf(o.categoryKey, CATEGORY_KEYS, `${p}.categoryKey`),
    kind: oneOf(o.kind, ['good', 'bad'] as const, `${p}.kind`),
    name: str(o.name, `${p}.name`),
    niyyah: optStr(o.niyyah, `${p}.niyyah`) ?? '',
    schedule: schedule(o.schedule, `${p}.schedule`),
    targetCount: Math.max(1, Math.round(num(o.targetCount ?? 1, `${p}.targetCount`))),
    unit: optStr(o.unit, `${p}.unit`),
    marblePerUnit: bool(o.marblePerUnit, `${p}.marblePerUnit`, false),
    shade: Math.round(num(o.shade ?? 0, `${p}.shade`)),
    reminders: arr(o.reminders ?? [], `${p}.reminders`).map((r, j) => reminder(r, `${p}.reminders[${j}]`)),
    isPreset: bool(o.isPreset, `${p}.isPreset`, false),
    presetKey: optStr(o.presetKey, `${p}.presetKey`),
    createdOn: date(o.createdOn, `${p}.createdOn`),
    archivedOn: optDate(o.archivedOn, `${p}.archivedOn`),
    sort: Math.round(num(o.sort ?? i, `${p}.sort`)),
    createdAt,
    updatedAt: optStr(o.updatedAt, `${p}.updatedAt`) ?? createdAt,
  };
  if (o.excuseGroup != null) h.excuseGroup = oneOf(o.excuseGroup, ['salah_fasting'] as const, `${p}.excuseGroup`);
  if (o.season != null) h.season = oneOf(o.season, ['ramadan'] as const, `${p}.season`);
  const rules = pastRules(o.pastRules ?? [], `${p}.pastRules`);
  if (rules.length) h.pastRules = rules;
  const gaps = pauses(o.pauses ?? [], `${p}.pauses`);
  if (gaps.length) h.pauses = gaps;
  return h;
}

function log(v: unknown, i: number): LogRecord {
  const p = `logs[${i}]`;
  const o = obj(v, p);
  const l: LogRecord = {
    id: str(o.id, `${p}.id`),
    habitId: str(o.habitId, `${p}.habitId`),
    localDate: date(o.localDate, `${p}.localDate`),
    hijriDate: str(o.hijriDate, `${p}.hijriDate`),
    type: oneOf(o.type, LOG_TYPES, `${p}.type`),
    count: Math.round(num(o.count ?? 1, `${p}.count`)),
    createdAt: str(o.createdAt, `${p}.createdAt`),
    undoneAt: optStr(o.undoneAt, `${p}.undoneAt`),
    repentedAt: optStr(o.repentedAt, `${p}.repentedAt`),
  };
  // Version 3 adds the prayer a salah log was for; older backups have none
  // (those logs count in order from Fajr), and it is left out when empty.
  if (o.prayer != null) l.prayer = oneOf<PrayerName>(o.prayer, PRAYERS, `${p}.prayer`);
  return l;
}

function excused(v: unknown, i: number): ExcusedPeriodRecord {
  const p = `excusedPeriods[${i}]`;
  const o = obj(v, p);
  return {
    id: str(o.id, `${p}.id`),
    start: date(o.start, `${p}.start`),
    end: optDate(o.end, `${p}.end`),
    scope: oneOf(o.scope, ['all', 'salah_fasting'] as const, `${p}.scope`),
    reason: optStr(o.reason, `${p}.reason`),
    createdAt: str(o.createdAt, `${p}.createdAt`),
  };
}

function jar(v: unknown, i: number, version: number): JarRecord {
  const p = `jars[${i}]`;
  const o = obj(v, p);
  const sealedAt = optStr(o.sealedAt, `${p}.sealedAt`);
  const j: JarRecord = {
    periodKey: str(o.periodKey, `${p}.periodKey`),
    periodType: oneOf(o.periodType, ['gregorian', 'hijri'] as const, `${p}.periodType`),
    label: str(o.label, `${p}.label`),
    openedAt: str(o.openedAt, `${p}.openedAt`),
    sealedAt,
    // The summary is derived data; keep it as-is when it is an object.
    summary: o.summary && typeof o.summary === 'object' ? (o.summary as JarRecord['summary']) : null,
  };
  const frozen = units(o.units);
  if (frozen) j.units = frozen;
  const seen = optStr(o.sealSeenAt, `${p}.sealSeenAt`);
  if (seen) j.sealSeenAt = seen;
  // Version 1 backups predate the flag: their sealed jars had their ceremony.
  else if (sealedAt && version < 2) j.sealSeenAt = sealedAt;
  return j;
}

function position(v: unknown, i: number): MarblePosition & { jarKey: string } {
  const p = `marblePositions[${i}]`;
  const o = obj(v, p);
  return {
    jarKey: str(o.jarKey, `${p}.jarKey`),
    marbleId: str(o.marbleId, `${p}.marbleId`),
    x: num(o.x, `${p}.x`),
    y: num(o.y, `${p}.y`),
    angle: num(o.angle ?? 0, `${p}.angle`),
  };
}

/** Parses a backup, upgrading older versions. Throws BackupError on anything malformed. */
export function parseBackup(input: unknown): BackupData {
  const o = obj(input, '(root)');
  if (o.format !== BACKUP_FORMAT) throw new BackupError('This file is not a Mizan backup.');
  const version = num(o.version, 'version');
  if (version > BACKUP_VERSION) {
    throw new BackupError('This backup was made by a newer version of the app. Update the app first.');
  }

  const habits = arr(o.habits, 'habits').map(habit);
  const habitIds = new Set(habits.map((h) => h.id));
  if (habitIds.size !== habits.length) throw new BackupError('Backup has duplicate habit ids.');
  const logs = arr(o.logs, 'logs').map(log);
  logs.forEach((l, i) => {
    if (!habitIds.has(l.habitId)) fail(`logs[${i}].habitId`, 'points to a habit that is not in the backup');
  });
  const jars = arr(o.jars ?? [], 'jars').map((j, i) => jar(j, i, version));
  const jarKeys = new Set(jars.map((j) => j.periodKey));
  const marblePositions = arr(o.marblePositions ?? [], 'marblePositions')
    .map(position)
    .filter((m) => jarKeys.has(m.jarKey));

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    schemaVersion: num(o.schemaVersion ?? 1, 'schemaVersion'),
    exportedAt: str(o.exportedAt, 'exportedAt'),
    settings: settingsFromStored(obj(o.settings ?? {}, 'settings')),
    habits,
    logs,
    excusedPeriods: arr(o.excusedPeriods ?? [], 'excusedPeriods').map(excused),
    jars,
    marblePositions,
  };
}
