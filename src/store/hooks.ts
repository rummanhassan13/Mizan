import { useEffect, useMemo } from 'react';
import { AppState } from 'react-native';
import { useStore } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
import type { LocalDate } from '../engine/types';
import type { ExcusedPeriodRecord, HabitRecord, Settings } from '../db/types';
import {
  buildHabitChips,
  buildMonthReview,
  groupChips,
  openExcused,
  selectCurrentJar,
  selectShelf,
  softCapInfo,
} from './selectors';
import type {
  ChipGroup,
  CurrentJar,
  HabitChip,
  MizanActions,
  MizanState,
  MizanStore,
  MonthReview,
  ShelfYear,
  SoftCapInfo,
} from './types';

/**
 * React hooks over the bound store. `initMizanStore()` (src/store/runtime.ts)
 * binds the app's store; tests bind their own with `bindMizanStore()`.
 */

let bound: MizanStore | null = null;

/** Makes `store` the one the hooks read. Pass null to unbind (tests). */
export function bindMizanStore(store: MizanStore | null): void {
  bound = store;
}

/** The store the hooks use. Throws if nothing is bound yet. */
export function getBoundMizanStore(): MizanStore {
  if (!bound) throw new Error('Mizan store is not initialised: call initMizanStore() at app start.');
  return bound;
}

/** Subscribes to a slice of state. The selector must return stable references (or use useShallow). */
export function useMizan<T>(selector: (s: MizanState) => T): T {
  return useStore(getBoundMizanStore(), selector);
}

const actionCache = new WeakMap<MizanStore, MizanActions>();

/** The store's actions. Stable for the store's lifetime, so safe in effect deps. */
export function useMizanActions(): MizanActions {
  const store = getBoundMizanStore();
  let actions = actionCache.get(store);
  if (!actions) {
    const s = store.getState();
    actions = Object.fromEntries(
      Object.entries(s).filter(([, v]) => typeof v === 'function'),
    ) as unknown as MizanActions;
    actionCache.set(store, actions);
  }
  return actions;
}

export const useMizanReady = (): boolean => useMizan((s) => s.ready);
export const useSettings = (): Settings => useMizan((s) => s.settings);

// Today ----------------------------------------------------------------------

/** Longest wait between clock checks, so time-zone or clock changes are noticed too. */
const MAX_TICK_MS = 15 * 60_000;

let watchers = 0;
let stopWatcher: (() => void) | null = null;

/** Refreshes the store's date just after each local midnight and whenever the app comes to the foreground. */
function startDayWatcher(store: MizanStore): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tick = () => store.getState().refreshToday();
  const schedule = () => {
    clearTimeout(timer);
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
    timer = setTimeout(() => {
      tick();
      schedule();
    }, Math.max(1000, Math.min(midnight.getTime() - now.getTime(), MAX_TICK_MS)));
  };
  const sub = AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      tick();
      schedule();
    }
  });
  schedule();
  return () => {
    clearTimeout(timer);
    sub?.remove();
  };
}

/**
 * The user's local date. Re-renders at midnight and when the app returns to
 * the foreground (which also seals a finished month). One shared watcher
 * runs however many components use it.
 */
export function useToday(): LocalDate {
  const store = getBoundMizanStore();
  useEffect(() => {
    watchers += 1;
    if (watchers === 1) stopWatcher = startDayWatcher(store);
    return () => {
      watchers -= 1;
      if (watchers === 0) {
        stopWatcher?.();
        stopWatcher = null;
      }
    };
  }, [store]);
  return useStore(store, (s) => s.today);
}

// Jar, chips, shelf, review --------------------------------------------------

/** This month's jar: period, label, marbles (stable ids), fill and haze. */
export function useCurrentJar(): CurrentJar {
  return useMizan(selectCurrentJar);
}

/** Per active habit, its state on `date` (defaults to today), in the user's order. */
export function useHabitChips(date?: LocalDate): HabitChip[] {
  const { habits, logs, excused, settings, today } = useMizan(
    useShallow((s: MizanState) => ({
      habits: s.habits,
      logs: s.logs,
      excused: s.excused,
      settings: s.settings,
      today: s.today,
    })),
  );
  const day = date ?? today;
  return useMemo(
    () => buildHabitChips({ habits, logs, excused, settings, today }, day),
    [habits, logs, excused, settings, today, day],
  );
}

/** Chips grouped by category for the home screen. */
export function useChipGroups(date?: LocalDate): ChipGroup[] {
  const chips = useHabitChips(date);
  const categories = useMizan((s) => s.categories);
  return useMemo(() => groupChips(chips, categories), [chips, categories]);
}

/** Sealed jars by year for the "Sent ahead" shelf. */
export function useShelf(): ShelfYear[] {
  return useMizan(selectShelf);
}

/** Month review data for a jar's period key (sealed or current). */
export function useMonthReview(periodKey: string): MonthReview {
  const d = useMizan(
    useShallow((s: MizanState) => ({
      habits: s.habits,
      logs: s.logs,
      excused: s.excused,
      settings: s.settings,
      jars: s.jars,
      today: s.today,
    })),
  );
  // useShallow keeps `d` the same object until one of its fields changes.
  return useMemo(() => buildMonthReview(d, periodKey), [d, periodKey]);
}

/** Jars sealed since the last acknowledgement (play the seal animation, then call acknowledgeSealed). */
export const useJustSealed = () => useMizan((s) => s.justSealed);

// Habits and excused periods -------------------------------------------------

/** Habits in the user's order; archived ones only when asked. */
export function useHabits(opts?: { includeArchived?: boolean }): HabitRecord[] {
  const habits = useMizan((s) => s.habits);
  const all = opts?.includeArchived ?? false;
  return useMemo(() => (all ? habits : habits.filter((h) => h.archivedOn == null)), [habits, all]);
}

/** One habit by id, or null. */
export function useHabit(id: string | undefined): HabitRecord | null {
  return useMizan((s) => (id ? s.habits.find((h) => h.id === id) ?? null : null));
}

/** Active habit count against the soft cap of 12. */
export function useSoftCap(): SoftCapInfo {
  const habits = useMizan((s) => s.habits);
  return useMemo(() => softCapInfo(habits), [habits]);
}

/** Excused periods still running or ending today or later, oldest first. */
export function useOpenExcused(): ExcusedPeriodRecord[] {
  const excused = useMizan((s) => s.excused);
  const today = useMizan((s) => s.today);
  return useMemo(() => openExcused(excused, today), [excused, today]);
}

/** Every excused period, for settings. */
export const useExcusedPeriods = (): ExcusedPeriodRecord[] => useMizan((s) => s.excused);
