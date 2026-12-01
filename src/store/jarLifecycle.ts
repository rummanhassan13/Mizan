import { periodKeyFor, periodLabel } from '../calendar/hijri';
import { freezeUnits } from '../engine/jar';
import { jarsToSeal, summarise } from '../engine/summary';
import type { LocalDate } from '../engine/types';
import type { JarRecord, MonthMode } from '../db/types';
import { cachedPeriod, jarFor, lastDayOf, lookupFor } from './selectors';
import type { MizanData } from './types';

/**
 * Month-end rules: which jars to seal, which to drop and which to open,
 * given the date and the user's calendar settings. Pure.
 */

export interface JarPlan {
  currentKey: string;
  mode: MonthMode;
  /** Open jars whose month has ended: cork, label, shelf. */
  seal: JarRecord[];
  /**
   * Open jars that no longer match the calendar (month mode switched, or the
   * Hijri offset moved today into an earlier month). Never sealed, so the
   * shelf only holds real months; their marbles live on in logs.
   */
  discard: string[];
  /** The current month's jar exists but was sealed (offset moved back): open it again. */
  reopen: boolean;
  /** No row yet for the current month. */
  create: boolean;
}

export function planJars(
  jars: readonly JarRecord[],
  today: LocalDate,
  mode: MonthMode,
  offset: number,
): JarPlan {
  const currentKey = periodKeyFor(today, mode, offset);
  const open = jars.filter((j) => !j.sealedAt);
  const sameMode = open.filter((j) => j.periodType === mode);
  const sealKeys = new Set(jarsToSeal(sameMode.map((j) => j.periodKey), currentKey));

  const seal: JarRecord[] = [];
  const discard: string[] = [];
  for (const j of open) {
    if (j.periodType === mode) {
      if (sealKeys.has(j.periodKey)) seal.push(j);
      else if (j.periodKey !== currentKey) discard.push(j.periodKey);
      continue;
    }
    // A jar from the other calendar: seal it if its month is over, else drop it.
    const ended = lastDayOf(cachedPeriod(j.periodKey, j.periodType, offset)) < today;
    if (ended) seal.push(j);
    else discard.push(j.periodKey);
  }
  seal.sort((a, b) => (a.openedAt < b.openedAt ? -1 : a.openedAt > b.openedAt ? 1 : a.periodKey < b.periodKey ? -1 : 1));

  const current = jars.find((j) => j.periodKey === currentKey);
  return {
    currentKey,
    mode,
    seal,
    discard,
    reopen: Boolean(current?.sealedAt),
    create: !current,
  };
}

/**
 * Seals a jar: rebuilds its marbles from logs, freezes the month summary,
 * label and every day's capacity. The ceremony is still owed (`sealSeenAt`
 * is cleared) until the screen acknowledges it.
 */
export function sealJar(d: MizanData, jar: JarRecord, sealedAt: string): JarRecord {
  const period = cachedPeriod(jar.periodKey, jar.periodType, d.settings.hijriOffset);
  const end = lastDayOf(period);
  const hijri = lookupFor(d.settings.hijriOffset);
  const units = freezeUnits(
    { habits: d.habits, logs: d.logs, excused: d.excused, period, hijri, frozenUnits: jar.units },
    end,
  );
  const { marbles, fill } = jarFor({ ...d, jars: [{ ...jar, units }] }, period, end);
  const summary = summarise({
    period,
    marbles,
    fill,
    habits: d.habits,
    logs: d.logs,
    excused: d.excused,
    today: end,
    hijri,
  });
  return {
    ...jar,
    label: periodLabel(jar.periodKey, jar.periodType),
    sealedAt,
    summary,
    units,
    sealSeenAt: undefined,
  };
}

/** A fresh, empty jar row for a month. */
export function newJar(periodKey: string, mode: MonthMode, openedAt: string): JarRecord {
  return {
    periodKey,
    periodType: mode,
    label: periodLabel(periodKey, mode),
    openedAt,
    sealedAt: null,
    summary: null,
  };
}
