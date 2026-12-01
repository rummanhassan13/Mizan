import { createStore } from 'zustand/vanilla';
import { toHijri } from '../calendar/hijri';
import { PRESETS } from '../data/presets';
import { addDays, maxDate, toLocalDate } from '../engine/dates';
import { GOLD_EVERY } from '../engine/streaks';
import type { LocalDate, LogType } from '../engine/types';
import { parseBackup } from '../db/backup';
import { DEFAULT_SETTINGS, withCountryDefaults } from '../db/settings';
import type { ExcusedPatch, ExcusedPeriodRecord, HabitRecord, JarRecord, LogRecord } from '../db/types';
import {
  activeHabitCount,
  applyHabitPatch,
  buildHabit,
  freeShade,
  HabitValidationError,
  isOverSoftCap,
  presetInput,
} from './habitFactory';
import { newJar, planJars, sealJar } from './jarLifecycle';
import { chipFor } from './selectors';
import type { LogOutcome, MizanData, MizanState, MizanStore, NewHabitInput, StoreDeps } from './types';

/**
 * The app's state and actions, wrapping a Repository. Created with zustand's
 * vanilla `createStore`, so it works in tests, in React (see hooks.ts) and in
 * headless background tasks alike.
 *
 * Every write goes to the repository first and then into state, so state
 * never shows something that was not saved.
 */

const pad = (n: number) => String(n).padStart(2, '0');

/** `YYYY-MM-DD` in the Hijri calendar, with the offset in force at log time. */
export function hijriDateKey(date: LocalDate, offset: number): string {
  const h = toHijri(date, offset);
  return `${h.year}-${pad(h.month)}-${pad(h.day)}`;
}

/** RFC 4122 v4-shaped id for environments without expo-crypto (tests). */
export function fallbackId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function createMizanStore(deps: StoreDeps): MizanStore {
  const { repo } = deps;
  const now = deps.now ?? (() => new Date());
  const newId = deps.newId ?? fallbackId;
  const nowIso = () => now().toISOString();
  const clockToday = () => toLocalDate(now());

  return createStore<MizanState>()((set, get) => {
    const loadAll = (): Omit<MizanData, 'ready' | 'today' | 'justSealed'> => ({
      settings: repo.getSettings(),
      categories: repo.listCategories(),
      habits: repo.listHabits(),
      logs: repo.listLogs(),
      excused: repo.listExcused(),
      jars: repo.listJars(),
    });

    /**
     * Seals finished months, drops jars that no longer match the calendar and
     * opens the current one. Nothing happens before onboarding. A finished
     * jar with no marbles is dropped rather than shelved: an empty month is
     * never put on display.
     */
    const syncJars = (): JarRecord[] => {
      const s = get();
      if (!s.settings.onboarded) return [];
      const plan = planJars(s.jars, s.today, s.settings.monthMode, s.settings.hijriOffset);
      if (!plan.seal.length && !plan.discard.length && !plan.reopen && !plan.create) return [];
      const at = nowIso();
      const sealed: JarRecord[] = [];
      for (const j of plan.seal) {
        const done = sealJar(s, j, at);
        const empty = (done.summary ? Object.values(done.summary.byKind).reduce((a, b) => a + b, 0) : 0) === 0;
        if (empty) {
          repo.deleteJar(j.periodKey);
        } else {
          repo.upsertJar(done);
          sealed.push(done);
        }
      }
      plan.discard.forEach((k) => repo.deleteJar(k));
      if (plan.create) repo.upsertJar(newJar(plan.currentKey, plan.mode, at));
      if (plan.reopen) {
        const j = repo.getJar(plan.currentKey);
        if (j) repo.upsertJar({ ...j, sealedAt: null, summary: null });
      }
      const sealedKeys = new Set(sealed.map((j) => j.periodKey));
      set({
        jars: repo.listJars(),
        justSealed: [...s.justSealed.filter((j) => !sealedKeys.has(j.periodKey)), ...sealed],
      });
      return sealed;
    };

    const refreshToday = (): boolean => {
      const today = clockToday();
      if (today === get().today) return false;
      set({ today });
      syncJars();
      return true;
    };

    const habitOrThrow = (id: string): HabitRecord => {
      const h = get().habits.find((x) => x.id === id);
      if (!h) throw new Error(`Habit ${id} not found`);
      return h;
    };

    const writeResult = (habit: HabitRecord) => {
      const activeCount = activeHabitCount(get().habits);
      return { habit, activeCount, overSoftCap: isOverSoftCap(activeCount) };
    };

    const replaceLog = (log: LogRecord) =>
      set({ logs: get().logs.map((l) => (l.id === log.id ? log : l)) });

    /** Shared path for the four log actions. */
    const addLog = (habitId: string, type: LogType, count: number): LogOutcome => {
      refreshToday();
      const s = get();
      const habit = habitOrThrow(habitId);
      if (habit.archivedOn && habit.archivedOn <= s.today) throw new Error('This habit is archived.');
      const forGood = type === 'done' || type === 'intended';
      if (forGood !== (habit.kind === 'good')) {
        throw new Error(`Cannot log "${type}" on a ${habit.kind} habit.`);
      }
      const before = chipFor(s, habit, s.today);
      const log: LogRecord = {
        id: newId(),
        habitId,
        localDate: s.today,
        hijriDate: hijriDateKey(s.today, s.settings.hijriOffset),
        type,
        count,
        createdAt: nowIso(),
        undoneAt: null,
        repentedAt: null,
      };
      repo.insertLog(log);
      set({ logs: [...s.logs, log] });
      const chip = chipFor(get(), habit, s.today);
      const targetMetNow = !before.met && chip.met;
      return {
        log,
        chip,
        targetMetNow,
        goldEarned: targetMetNow && chip.streak > 0 && chip.streak % GOLD_EVERY === 0,
      };
    };

    const insertHabit = (input: NewHabitInput): HabitRecord => {
      const s = get();
      const habit = buildHabit(input, { id: newId(), today: s.today, nowIso: nowIso(), existing: s.habits });
      repo.insertHabit(habit);
      set({ habits: repo.listHabits() });
      return habit;
    };

    const excusedOrThrow = (id: string): ExcusedPeriodRecord => {
      const p = get().excused.find((x) => x.id === id);
      if (!p) throw new Error(`Excused period ${id} not found`);
      return p;
    };

    const saveExcused = (id: string, patch: ExcusedPatch): ExcusedPeriodRecord => {
      const current = excusedOrThrow(id);
      const merged = { ...current, ...patch };
      if (merged.end != null && merged.end < merged.start) merged.end = merged.start;
      const saved = repo.updateExcused(id, {
        start: merged.start,
        end: merged.end,
        scope: merged.scope,
        reason: merged.reason?.trim() || null,
      });
      if (!saved) throw new Error(`Excused period ${id} not found`);
      set({ excused: repo.listExcused() });
      return saved;
    };

    return {
      ready: false,
      today: clockToday(),
      settings: DEFAULT_SETTINGS,
      categories: [],
      habits: [],
      logs: [],
      excused: [],
      jars: [],
      justSealed: [],

      init() {
        set({ ...loadAll(), today: clockToday(), justSealed: [] });
        syncJars();
        set({ ready: true });
      },

      refreshToday,

      completeOnboarding(input) {
        refreshToday();
        const created: HabitRecord[] = [];
        const taken = new Set(get().habits.filter((h) => h.archivedOn == null).map((h) => h.presetKey));
        for (const key of input.presetKeys) {
          const preset = PRESETS.find((p) => p.key === key);
          if (!preset || taken.has(key)) continue;
          taken.add(key);
          created.push(insertHabit(presetInput(preset)));
        }
        for (const custom of input.customHabits ?? []) created.push(insertHabit(custom));
        get().setSettings({ ...withCountryDefaults(input.settings), onboarded: true });
        const activeCount = activeHabitCount(get().habits);
        return { habits: created, activeCount, overSoftCap: isOverSoftCap(activeCount) };
      },

      setSettings(patch) {
        const prev = get().settings;
        const next = repo.updateSettings(patch);
        set({ settings: next });
        if (
          next.monthMode !== prev.monthMode ||
          next.hijriOffset !== prev.hijriOffset ||
          next.onboarded !== prev.onboarded
        ) {
          syncJars();
        }
        return next;
      },

      addHabit(input) {
        refreshToday();
        return writeResult(insertHabit(input));
      },

      updateHabit(id, patch) {
        const s = get();
        const current = habitOrThrow(id);
        const applied = applyHabitPatch(current, patch, {
          hasLogs: s.logs.some((l) => l.habitId === id),
          habits: s.habits,
        });
        const saved = repo.updateHabit(id, applied, nowIso());
        set({ habits: repo.listHabits() });
        return saved;
      },

      archiveHabit(id) {
        refreshToday();
        const s = get();
        const habit = habitOrThrow(id);
        if (habit.archivedOn) return habit;
        // Keep today's deed in the jar when it was already logged; otherwise it ends today.
        const loggedToday = s.logs.some((l) => l.habitId === id && l.localDate === s.today && !l.undoneAt);
        const archivedOn = loggedToday ? addDays(s.today, 1) : s.today;
        const saved = repo.updateHabit(id, { archivedOn }, nowIso());
        set({ habits: repo.listHabits() });
        return saved;
      },

      restoreHabit(id) {
        refreshToday();
        const s = get();
        const habit = habitOrThrow(id);
        if (!habit.archivedOn) return writeResult(habit);
        const clash = s.habits.some(
          (h) => h.id !== id && h.archivedOn == null && h.categoryKey === habit.categoryKey && h.shade === habit.shade,
        );
        const shade = clash ? freeShade(s.habits, habit.categoryKey, id) : habit.shade;
        const saved = repo.updateHabit(id, { archivedOn: null, shade }, nowIso());
        set({ habits: repo.listHabits() });
        return writeResult(saved);
      },

      deleteHabit(id) {
        repo.deleteHabit(id);
        set({ habits: repo.listHabits(), logs: get().logs.filter((l) => l.habitId !== id) });
      },

      reorderHabits(ids) {
        repo.reorderHabits(ids, nowIso());
        set({ habits: repo.listHabits() });
      },

      logDone(habitId, count = 1) {
        const n = Math.round(count);
        if (!Number.isFinite(n) || n < 1) throw new HabitValidationError('Count must be at least 1.', 'count_min');
        return addLog(habitId, 'done', n);
      },

      logIntended(habitId) {
        refreshToday();
        const s = get();
        const existing = s.logs.find(
          (l) => l.habitId === habitId && l.localDate === s.today && l.type === 'intended' && !l.undoneAt,
        );
        if (existing) {
          const chip = chipFor(s, habitOrThrow(habitId), s.today);
          return { log: existing, chip, targetMetNow: false, goldEarned: false };
        }
        return addLog(habitId, 'intended', 1);
      },

      logResisted: (habitId) => addLog(habitId, 'resisted', 1),
      logSlipped: (habitId) => addLog(habitId, 'slipped', 1),

      undoToday(habitId) {
        refreshToday();
        const undone = repo.undoLatestLog(habitId, get().today, nowIso());
        if (undone) replaceLog(undone);
        return undone;
      },

      makeTawbah(logId) {
        const log = get().logs.find((l) => l.id === logId);
        if (!log) throw new Error(`Log ${logId} not found`);
        if (log.type !== 'slipped' || log.undoneAt) throw new Error('Tawbah applies to a slipped marble.');
        if (log.repentedAt) return log;
        const saved = repo.setLogRepented(logId, nowIso());
        if (!saved) throw new Error(`Log ${logId} not found`);
        replaceLog(saved);
        return saved;
      },

      startExcused({ scope, reason, start }) {
        refreshToday();
        const s = get();
        const from = start ?? s.today;
        const open = s.excused.find(
          (p) => p.scope === scope && p.start <= from && (p.end == null || p.end >= from),
        );
        if (open) return open;
        const period: ExcusedPeriodRecord = {
          id: newId(),
          start: from,
          end: null,
          scope,
          reason: reason?.trim() || null,
          createdAt: nowIso(),
        };
        repo.insertExcused(period);
        set({ excused: repo.listExcused() });
        return period;
      },

      endExcused(id, end) {
        refreshToday();
        const p = excusedOrThrow(id);
        return saveExcused(id, { end: maxDate(end ?? get().today, p.start) });
      },

      updateExcused: saveExcused,

      deleteExcused(id) {
        repo.deleteExcused(id);
        set({ excused: repo.listExcused() });
      },

      sealPendingJars() {
        const today = clockToday();
        if (today !== get().today) set({ today });
        return syncJars();
      },

      acknowledgeSealed() {
        set({ justSealed: [] });
      },

      saveMarblePositions(jarKey, positions) {
        repo.saveMarblePositions(jarKey, positions);
      },

      loadMarblePositions: (jarKey) => repo.loadMarblePositions(jarKey),

      exportBackup: () => repo.exportAll(nowIso()),

      importBackup(raw) {
        const data = parseBackup(raw);
        repo.importAll(data);
        set({ ...loadAll(), today: clockToday(), justSealed: [] });
        syncJars();
        return data;
      },

      deleteEverything() {
        repo.deleteAll();
        set({ ...loadAll(), today: clockToday(), justSealed: [] });
      },
    };
  });
}
