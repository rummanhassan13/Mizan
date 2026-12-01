import { target } from './schedule';
import type { Habit, LocalDate, Log } from './types';

/** What happened for one habit on one day, from its non-undone logs. */
export interface DayState {
  units: number;
  resisted: number;
  slipped: number;
  intended: boolean;
  /** Logs in creation order. */
  logs: Log[];
}

export type LogIndex = Map<string, DayState>;

const key = (habitId: string, date: LocalDate) => `${habitId}|${date}`;

/** Groups active (non-undone) logs by habit and day. */
export function indexLogs(logs: readonly Log[]): LogIndex {
  const index: LogIndex = new Map();
  const active = logs
    .filter((l) => !l.undoneAt)
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0));
  for (const l of active) {
    const k = key(l.habitId, l.localDate);
    let s = index.get(k);
    if (!s) {
      s = { units: 0, resisted: 0, slipped: 0, intended: false, logs: [] };
      index.set(k, s);
    }
    s.logs.push(l);
    if (l.type === 'done') s.units += Math.max(0, l.count);
    else if (l.type === 'resisted') s.resisted += 1;
    else if (l.type === 'slipped') s.slipped += 1;
    else if (l.type === 'intended') s.intended = true;
  }
  return index;
}

export function dayState(index: LogIndex, habitId: string, date: LocalDate): DayState | undefined {
  return index.get(key(habitId, date));
}

/**
 * A good habit's day is met when that day's target is reached (a later edit
 * of the target doesn't change past days). A bad habit's day is met when the
 * urge was resisted at least once and never given in to.
 */
export function isMet(habit: Habit, state: DayState | undefined): boolean {
  if (!state) return false;
  if (habit.kind === 'good') return state.units >= target(habit, state.logs[0]?.localDate);
  return state.resisted > 0 && state.slipped === 0;
}
