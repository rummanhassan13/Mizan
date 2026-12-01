import { minDate } from '../../engine/dates';
import type { LocalDate, Marble } from '../../engine/types';
import type { LogRecord } from '../../db/types';
import { cachedPeriod, frozenUnitsFor, jarFor, lastDayOf } from '../../store/selectors';
import type { MizanData } from '../../store/types';

/**
 * Marbles for a jar on the shelf, rebuilt from logs only when something that
 * jar depends on changed.
 *
 * Every log, undo or tawbah gives the store a new `logs` array, but a jar
 * only depends on the logs dated inside its own month (plus older logs that
 * feed streaks, which never change on their own: logs are only ever added
 * or undone for today, and deleting a habit or restoring a backup replaces
 * `habits` too). So each jar keeps its last result and is rebuilt only when
 * its own days' logs, the habits, the excused periods, its frozen unit sizes,
 * the Hijri offset, the moon-marble setting or its judged-up-to day change.
 * A sealed jar therefore keeps the same marbles array, and the shelf never
 * re-reads positions or re-records its picture, while today is being logged.
 */

export type ShelfJarData = Pick<MizanData, 'habits' | 'logs' | 'excused' | 'settings' | 'jars' | 'today'>;

interface Entry {
  habits: ShelfJarData['habits'];
  excused: ShelfJarData['excused'];
  units: string;
  offset: number;
  moon: boolean;
  judgedTo: LocalDate;
  /** The logs on each of the period's days, by position in `period.days`. */
  dayLogs: readonly (readonly LogRecord[] | undefined)[];
  marbles: Marble[];
}

const EMPTY: Marble[] = [];
const PERIOD_KEY = /^\d{4}-(0[1-9]|1[0-2])$/;
const entries = new Map<string, Entry>();
const byDateCache = new WeakMap<readonly LogRecord[], Map<LocalDate, LogRecord[]>>();

/** Logs grouped by local date, built once per `logs` array and shared by every jar. */
function logsByDate(logs: readonly LogRecord[]): Map<LocalDate, LogRecord[]> {
  let map = byDateCache.get(logs);
  if (!map) {
    map = new Map();
    for (const l of logs) {
      const list = map.get(l.localDate);
      if (list) list.push(l);
      else map.set(l.localDate, [l]);
    }
    byDateCache.set(logs, map);
  }
  return map;
}

function sameLogs(a: readonly LogRecord[] | undefined, b: readonly LogRecord[] | undefined): boolean {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  return a.every((l, i) => l === b[i]);
}

function isFresh(e: Entry, d: ShelfJarData, units: string, judgedTo: LocalDate, dayLogs: Entry['dayLogs']): boolean {
  return (
    e.habits === d.habits &&
    e.excused === d.excused &&
    e.units === units &&
    e.offset === d.settings.hijriOffset &&
    e.moon === d.settings.moonMarbles &&
    e.judgedTo === judgedTo &&
    e.dayLogs.length === dayLogs.length &&
    e.dayLogs.every((logs, i) => sameLogs(logs, dayLogs[i]))
  );
}

/**
 * The marbles of the jar for `periodKey`, rebuilt from logs (so tawbah made
 * after the seal shows as a pearl). Returns the same array while nothing the
 * jar depends on changed, so it is safe as a store selector. Never throws.
 */
export function shelfJarMarbles(periodKey: string, mode: 'gregorian' | 'hijri', d: ShelfJarData): Marble[] {
  // periodFor() expects a well-formed key ("2026-12"); never hand it anything else.
  if (!PERIOD_KEY.test(periodKey)) return EMPTY;
  const offset = d.settings.hijriOffset;
  let period;
  try {
    period = cachedPeriod(periodKey, mode, offset);
  } catch {
    return EMPTY;
  }
  const judgedTo = minDate(d.today, lastDayOf(period));
  const units = JSON.stringify(frozenUnitsFor(d.jars, period) ?? null);
  const byDate = logsByDate(d.logs);
  const dayLogs = period.days.map((day) => byDate.get(day));
  const key = `${mode}|${periodKey}`;
  const cached = entries.get(key);
  if (cached && isFresh(cached, d, units, judgedTo, dayLogs)) return cached.marbles;

  let marbles: Marble[];
  try {
    marbles = jarFor(d, period, d.today).marbles;
  } catch {
    marbles = EMPTY;
  }
  entries.set(key, {
    habits: d.habits,
    excused: d.excused,
    units,
    offset,
    moon: d.settings.moonMarbles,
    judgedTo,
    dayLogs,
    marbles,
  });
  return marbles;
}

/** Forgets every cached jar (tests). */
export function clearShelfJarCache(): void {
  entries.clear();
}
