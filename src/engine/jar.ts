import { KIND_WEIGHT, unitSizes } from './capacity';
import { dayState, indexLogs, isMet } from './days';
import { isScheduled, target } from './schedule';
import { expectedDays, streakInfo } from './streaks';
import type {
  ExcusedPeriod,
  Habit,
  HijriLookup,
  LocalDate,
  Log,
  Marble,
  MarbleKind,
  Period,
} from './types';

export interface JarInput {
  habits: readonly Habit[];
  logs: readonly Log[];
  excused: readonly ExcusedPeriod[];
  period: Period;
  /** The user's current local date; nothing after it is judged. */
  today: LocalDate;
  hijri: HijriLookup;
  /** Moon marbles ship in v1.1; off by default. */
  moonMarbles?: boolean;
}

export interface Jar {
  marbles: Marble[];
  /** Sum of marble sizes. 1 means the jar is exactly full; it can exceed 1. */
  fill: number;
}

/** Minimum scheduled days in a period before a moon marble can be earned. */
export const MOON_MIN_DAYS = 7;

const ORDER: Record<MarbleKind, number> = {
  good: 0,
  intended: 0,
  resisted: 0,
  slipped: 0,
  tawbah: 0,
  gold: 1,
  moon: 2,
};

/**
 * Derives every marble in a month jar from logs. Marbles are never stored as
 * the source of truth; this can be re-run at any time and returns the same
 * ids, so saved positions keep matching.
 */
export function buildJar(input: JarInput): Jar {
  const { habits, logs, excused, period, today, hijri } = input;
  const byId = new Map(habits.map((h) => [h.id, h]));
  const inPeriod = new Set(period.days);
  const index = indexLogs(logs);
  const sizes = unitSizes(period, habits, excused, hijri, index);
  const marbles: Marble[] = [];

  const push = (
    kind: MarbleKind,
    habit: Habit,
    date: LocalDate,
    id: string,
    at: string,
    logId?: string,
  ) => {
    marbles.push({
      id,
      kind,
      habitId: habit.id,
      categoryKey: habit.categoryKey,
      shade: habit.shade,
      date,
      logId,
      size: (sizes.get(date) ?? 0) * KIND_WEIGHT[kind],
      at,
    });
  };

  // 1. Marbles that come straight from logs.
  const seen = new Set<string>();
  for (const date of period.days) {
    if (date > today) break;
    for (const habit of habits) {
      const state = dayState(index, habit.id, date);
      if (!state) continue;
      const k = `${habit.id}|${date}`;
      if (seen.has(k)) continue;
      seen.add(k);

      if (habit.kind === 'bad') {
        for (const l of state.logs) {
          if (l.type === 'resisted') push('resisted', habit, date, l.id, l.createdAt, l.id);
          if (l.type === 'slipped')
            push(l.repentedAt ? 'tawbah' : 'slipped', habit, date, l.id, l.createdAt, l.id);
        }
        continue;
      }

      const t = target(habit);
      let units = 0;
      for (const l of state.logs) {
        if (l.type !== 'done') continue;
        const before = units;
        units += Math.max(0, l.count);
        if (habit.marblePerUnit) {
          for (let u = before + 1; u <= Math.min(units, t); u++) {
            push('good', habit, date, `good:${habit.id}:${date}:${u}`, l.createdAt, l.id);
          }
        } else if (before < t && units >= t) {
          push('good', habit, date, `good:${habit.id}:${date}`, l.createdAt, l.id);
        }
      }

      if (state.intended && !isMet(habit, state)) {
        const first = state.logs.find((l) => l.type === 'intended')!;
        push('intended', habit, date, `intended:${habit.id}:${date}`, first.createdAt, first.id);
      }
    }
  }

  // 2. Gold marbles for every seventh day of a streak (streaks cross month boundaries).
  for (const habit of habits) {
    const { goldDates } = streakInfo(habit, index, excused, today, hijri);
    for (const date of goldDates) {
      if (!inPeriod.has(date)) continue;
      push('gold', habit, date, `gold:${habit.id}:${date}`, lastLogAt(index, habit.id, date));
    }
  }

  // 3. Moon marbles for a habit met on every scheduled day of the month.
  if (input.moonMarbles) {
    for (const habit of habits) {
      const moon = moonDate(habit, period, index, excused, today, hijri);
      if (moon) push('moon', habit, moon, `moon:${habit.id}:${period.key}`, lastLogAt(index, habit.id, moon));
    }
  }

  marbles.sort((a, b) =>
    a.at !== b.at ? (a.at < b.at ? -1 : 1) : ORDER[a.kind] - ORDER[b.kind] || (a.id < b.id ? -1 : 1),
  );
  const fill = marbles.reduce((sum, m) => sum + m.size, 0);
  return { marbles, fill };
}

function lastLogAt(index: ReturnType<typeof indexLogs>, habitId: string, date: LocalDate): string {
  const logs = dayState(index, habitId, date)?.logs ?? [];
  return logs.length ? logs[logs.length - 1].createdAt : `${date}T23:59:59.999Z`;
}

function moonDate(
  habit: Habit,
  period: Period,
  index: ReturnType<typeof indexLogs>,
  excused: readonly ExcusedPeriod[],
  today: LocalDate,
  hijri: HijriLookup,
): LocalDate | null {
  const end = period.days[period.days.length - 1];
  if (habit.archivedOn && habit.archivedOn <= end) return null;
  const scheduled = period.days.filter((d) => isScheduled(habit, d, hijri));
  const last = scheduled[scheduled.length - 1];
  if (!last || last > today) return null;
  const { expected, met } = expectedDays(habit, scheduled, index, excused, hijri);
  if (expected.length < MOON_MIN_DAYS || met.length !== expected.length) return null;
  return met[met.length - 1];
}
