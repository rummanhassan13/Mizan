import { hijriLookup, periodFor, periodKeyFor, periodLabel } from '../calendar/hijri';
import { ACTIVE_HABIT_SOFT_CAP } from '../data/presets';
import { minDate } from '../engine/dates';
import { dayState, indexLogs, isMet, type LogIndex } from '../engine/days';
import { hazeLevel } from '../engine/haze';
import { buildJar, type Jar } from '../engine/jar';
import { isActive, isExcused, isScheduled, target } from '../engine/schedule';
import { expectedDays, streakInfo } from '../engine/streaks';
import { summarise } from '../engine/summary';
import type { HijriLookup, LocalDate, Period } from '../engine/types';
import type { ExcusedPeriodRecord, HabitRecord, JarRecord, MonthMode } from '../db/types';
import type {
  ChipGroup,
  CurrentJar,
  HabitChip,
  MizanData,
  MonthReview,
  ShelfYear,
  SoftCapInfo,
} from './types';

/**
 * Pure, memoised read models built from store data with the engine.
 * Every function here is safe to call outside React (notifications,
 * background tasks) and is what the hooks in hooks.ts wrap.
 */

// Calendar caches -----------------------------------------------------------

const lookups = new Map<number, HijriLookup>();

/** A cached Hijri lookup for the given offset. */
export function lookupFor(offset: number): HijriLookup {
  let l = lookups.get(offset);
  if (!l) {
    l = hijriLookup(offset);
    lookups.set(offset, l);
  }
  return l;
}

const periods = new Map<string, Period>();

/** A cached `periodFor`, since Hijri months take a little work to resolve. */
export function cachedPeriod(key: string, mode: MonthMode, offset: number): Period {
  const k = `${mode}|${key}|${offset}`;
  let p = periods.get(k);
  if (!p) {
    p = periodFor(key, mode, offset);
    periods.set(k, p);
  }
  return p;
}

/** The current month jar's period for the user's month mode and Hijri offset. */
export function currentPeriod(settings: MizanData['settings'], today: LocalDate): Period {
  const key = periodKeyFor(today, settings.monthMode, settings.hijriOffset);
  return cachedPeriod(key, settings.monthMode, settings.hijriOffset);
}

export function lastDayOf(period: Period): LocalDate {
  return period.days[period.days.length - 1];
}

const indexes = new WeakMap<readonly unknown[], LogIndex>();

/** Engine log index, cached per logs array. */
export function logIndex(logs: MizanData['logs']): LogIndex {
  let i = indexes.get(logs);
  if (!i) {
    i = indexLogs(logs);
    indexes.set(logs, i);
  }
  return i;
}

/** Remembers the last result while every dependency is identical (===). */
export function memoLast<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  let lastArgs: A | null = null;
  let last: R;
  return (...args: A) => {
    if (lastArgs && lastArgs.length === args.length && lastArgs.every((a, i) => a === args[i])) return last;
    last = fn(...args);
    lastArgs = args;
    return last;
  };
}

// Jars ----------------------------------------------------------------------

/** `jars` carries each jar's frozen capacity; without it sizes are worked out afresh. */
type JarData = Pick<MizanData, 'habits' | 'logs' | 'excused' | 'settings'> & { jars?: readonly JarRecord[] };

/** The capacity frozen on a period's jar row, if any. */
export function frozenUnitsFor(jars: readonly JarRecord[] | undefined, period: Period) {
  return jars?.find((j) => j.periodKey === period.key && j.periodType === period.mode)?.units ?? null;
}

/** Builds any period's jar from logs, judging nothing after `today`. */
export function jarFor(d: JarData, period: Period, today: LocalDate): Jar {
  return buildJar({
    frozenUnits: frozenUnitsFor(d.jars, period),
    habits: d.habits,
    logs: d.logs,
    index: logIndex(d.logs),
    excused: d.excused,
    period,
    today: minDate(today, lastDayOf(period)),
    hijri: lookupFor(d.settings.hijriOffset),
    moonMarbles: d.settings.moonMarbles,
  });
}

const currentJarMemo = memoLast(
  (
    habits: MizanData['habits'],
    logs: MizanData['logs'],
    excused: MizanData['excused'],
    jars: MizanData['jars'],
    settings: MizanData['settings'],
    today: LocalDate,
  ): CurrentJar => {
    const period = currentPeriod(settings, today);
    const { marbles, fill } = jarFor({ habits, logs, excused, settings, jars }, period, today);
    return {
      period,
      label: periodLabel(period.key, period.mode),
      jar: jars.find((j) => j.periodKey === period.key) ?? null,
      marbles,
      fill,
      haze: hazeLevel(logs, today),
    };
  },
);

/** The jar on the home screen: this month's marbles, fill and haze. Memoised. */
export function selectCurrentJar(s: MizanData): CurrentJar {
  return currentJarMemo(s.habits, s.logs, s.excused, s.jars, s.settings, s.today);
}

/** Sealed jars grouped by (calendar, year), newest year first, months oldest first. */
export function buildShelf(jars: readonly JarRecord[]): ShelfYear[] {
  const groups = new Map<string, ShelfYear>();
  for (const j of jars) {
    if (!j.sealedAt) continue;
    const year = Number(j.periodKey.slice(0, 4));
    const k = `${j.periodType}|${year}`;
    let g = groups.get(k);
    if (!g) {
      g = { mode: j.periodType, year, jars: [] };
      groups.set(k, g);
    }
    g.jars.push(j);
  }
  const out = [...groups.values()];
  for (const g of out) g.jars.sort((a, b) => (a.periodKey < b.periodKey ? -1 : 1));
  // Newest first by when the year's last jar was opened, so mixed calendars still read in time order.
  const latest = (g: ShelfYear) => g.jars.reduce((m, j) => (j.openedAt > m ? j.openedAt : m), '');
  return out.sort((a, b) => (latest(a) > latest(b) ? -1 : latest(a) < latest(b) ? 1 : b.year - a.year));
}

const shelfMemo = memoLast(buildShelf);
/** Memoised shelf for the store's jars. */
export function selectShelf(s: MizanData): ShelfYear[] {
  return shelfMemo(s.jars);
}

/** The store data a month review depends on. */
export type ReviewData = Pick<MizanData, 'habits' | 'logs' | 'excused' | 'settings' | 'jars' | 'today'>;

/**
 * Month review for a jar (sealed or current). Marbles and numbers are
 * recomputed from logs, so later tawbah is reflected; the jar row carries
 * the label and the summary frozen at seal time.
 */
export function buildMonthReview(d: ReviewData, periodKey: string): MonthReview {
  const jar = d.jars.find((j) => j.periodKey === periodKey) ?? null;
  const mode = jar?.periodType ?? d.settings.monthMode;
  const period = cachedPeriod(periodKey, mode, d.settings.hijriOffset);
  const judgedTo = minDate(d.today, lastDayOf(period));
  const { marbles, fill } = jarFor(d, period, d.today);
  const hijri = lookupFor(d.settings.hijriOffset);
  const summary = summarise({
    period,
    marbles,
    fill,
    habits: d.habits,
    logs: d.logs,
    excused: d.excused,
    today: judgedTo,
    hijri,
  });
  const index = logIndex(d.logs);
  const days = period.days.filter((x) => x <= judgedTo);
  const habits = d.habits
    .filter((h) => days.some((x) => isActive(h, x)))
    .map((habit) => {
      const { expected, met } = expectedDays(habit, days, index, d.excused, hijri);
      return { habit, expected: expected.length, met: met.length };
    });
  return {
    periodKey,
    label: jar?.label ?? periodLabel(periodKey, mode),
    period,
    jar,
    marbles,
    fill,
    summary,
    bestHabit: d.habits.find((h) => h.id === summary.bestHabitId) ?? null,
    habits,
  };
}

// Habits and chips ----------------------------------------------------------

/** The store data a chip depends on. */
export type ChipData = Pick<MizanData, 'logs' | 'excused' | 'settings' | 'today'>;

/**
 * Habits that get a chip on `date`. Archived habits never show from today
 * on; for past dates, whatever existed that day.
 */
export function chipHabits(habits: readonly HabitRecord[], date: LocalDate, today: LocalDate): HabitRecord[] {
  return habits.filter((h) =>
    date >= today ? h.archivedOn == null && h.createdOn <= date : isActive(h, date),
  );
}

/** One habit's chip state on a date. */
export function chipFor(d: ChipData, habit: HabitRecord, date: LocalDate): HabitChip {
  const index = logIndex(d.logs);
  const hijri = lookupFor(d.settings.hijriOffset);
  const state = dayState(index, habit.id, date);
  const units = state?.units ?? 0;
  // The target in force on that date: an edit made later doesn't rewrite past days.
  const t = target(habit, date);
  return {
    habit,
    scheduled: isScheduled(habit, date, hijri),
    excused: isExcused(habit, date, d.excused),
    units,
    target: t,
    progress: habit.kind === 'good' ? Math.min(1, units / t) : 0,
    met: isMet(habit, state),
    intended: state?.intended ?? false,
    resisted: state?.resisted ?? 0,
    slipped: state?.slipped ?? 0,
    unrepentedSlipLogIds: (state?.logs ?? [])
      .filter((l) => l.type === 'slipped' && !l.repentedAt)
      .map((l) => l.id),
    streak: streakInfo(habit, index, d.excused, minDate(date, d.today), hijri).current,
    canUndo: date === d.today && (state?.logs.length ?? 0) > 0,
  };
}

/** Chips for every habit shown on `date`, in the user's order. */
export function buildHabitChips(d: ChipData & Pick<MizanData, 'habits'>, date: LocalDate): HabitChip[] {
  return chipHabits(d.habits, date, d.today).map((h) => chipFor(d, h, date));
}

/** Chips grouped under their category, categories in fixed order, empty ones left out. */
export function groupChips(chips: readonly HabitChip[], categories: MizanData['categories']): ChipGroup[] {
  return [...categories]
    .sort((a, b) => a.sort - b.sort)
    .map((category) => ({ category, chips: chips.filter((c) => c.habit.categoryKey === category.key) }))
    .filter((g) => g.chips.length > 0);
}

/** Habits not archived, in the user's order. */
export function selectActiveHabits(s: Pick<MizanData, 'habits'>): HabitRecord[] {
  return s.habits.filter((h) => h.archivedOn == null);
}

/** How close the user is to the soft cap of 12 active habits. */
export function softCapInfo(habits: readonly HabitRecord[]): SoftCapInfo {
  const active = habits.filter((h) => h.archivedOn == null).length;
  return {
    active,
    cap: ACTIVE_HABIT_SOFT_CAP,
    over: active > ACTIVE_HABIT_SOFT_CAP,
    atOrOver: active >= ACTIVE_HABIT_SOFT_CAP,
  };
}

// Excused periods -----------------------------------------------------------

/** Excused periods covering `date`. */
export function excusedOn(excused: readonly ExcusedPeriodRecord[], date: LocalDate): ExcusedPeriodRecord[] {
  return excused.filter((p) => p.start <= date && (p.end == null || date <= p.end));
}

/** Ids of habits paused on `date` (their reminders should stop). */
export function pausedHabitIds(d: Pick<MizanData, 'habits' | 'excused'>, date: LocalDate): string[] {
  return d.habits.filter((h) => isExcused(h, date, d.excused)).map((h) => h.id);
}

/** Excused periods still open (no end date) or ending today or later. */
export function openExcused(excused: readonly ExcusedPeriodRecord[], today: LocalDate): ExcusedPeriodRecord[] {
  return excused.filter((p) => p.end == null || p.end >= today);
}
