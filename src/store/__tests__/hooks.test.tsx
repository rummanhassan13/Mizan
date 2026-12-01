import { act, renderHook } from '@testing-library/react-native';
import { AppState } from 'react-native';
import { migrate } from '../../db/migrations';
import { createSqliteRepository } from '../../db/sqliteRepo';
import { nodeSqliteAvailable, openNodeSqlite } from '../../db/__tests__/nodeSqliteClient';
import {
  bindMizanStore,
  getBoundMizanStore,
  useChipGroups,
  useCurrentJar,
  useHabitChips,
  useMizanActions,
  useMonthReview,
  useShelf,
  useSoftCap,
  useToday,
} from '../hooks';
import { habitId, makeTestStore, onboarded } from './helpers';

afterEach(() => bindMizanStore(null));

describe('hooks', () => {
  it('throw a clear error before the store is bound', async () => {
    expect(() => getBoundMizanStore()).toThrow(/initMizanStore/);
  });

  it('re-render the jar and chips when a deed is logged', async () => {
    const t = onboarded();
    bindMizanStore(t.store);
    const { result } = await renderHook(() => ({
      jar: useCurrentJar(),
      chips: useHabitChips(),
      groups: useChipGroups(),
      actions: useMizanActions(),
    }));
    expect(result.current.jar.marbles).toHaveLength(0);
    expect(result.current.groups.map((g) => g.category.key)).toEqual(['huquq_allah', 'huquq_ibad', 'body']);

    await act(async () => {
      result.current.actions.logDone(habitId(t, 'salah'));
    });
    expect(result.current.jar.marbles).toHaveLength(1);
    expect(result.current.chips.find((c) => c.habit.presetKey === 'salah')?.units).toBe(1);
  });

  it('returns stable actions and memoised values across unrelated renders', async () => {
    const t = onboarded();
    bindMizanStore(t.store);
    const { result, rerender } = await renderHook(() => ({
      actions: useMizanActions(),
      jar: useCurrentJar(),
      chips: useHabitChips(),
      cap: useSoftCap(),
    }));
    const first = result.current;
    await rerender({});
    expect(result.current.actions).toBe(first.actions);
    expect(result.current.jar).toBe(first.jar);
    expect(result.current.chips).toBe(first.chips);
    expect(result.current.cap).toEqual({ active: 3, cap: 12, over: false, atOrOver: false });
  });

  it('useToday refreshes on foreground and seals a finished month', async () => {
    const listeners: Array<(s: string) => void> = [];
    const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, fn: (s: string) => void) => {
      listeners.push(fn);
      return { remove: jest.fn() };
    }) as unknown as typeof AppState.addEventListener);

    const t = onboarded(['salah']);
    t.store.getState().logDone(habitId(t, 'salah'));
    bindMizanStore(t.store);
    const { result, unmount } = await renderHook(() => ({ today: useToday(), shelf: useShelf() }));
    expect(result.current.today).toBe('2026-12-01');
    expect(listeners).toHaveLength(1);

    t.setNow('2027-01-01', '08:00');
    await act(async () => listeners[0]('active'));
    expect(result.current.today).toBe('2027-01-01');
    expect(result.current.shelf[0].jars.map((j) => j.periodKey)).toEqual(['2026-12']);
    await unmount();
    spy.mockRestore();
  });

  it('useToday re-renders at local midnight', async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 1, 23, 59, 0) });
    try {
      const t = makeTestStore('2026-12-01');
      t.setNow('2026-12-01', '23:59');
      bindMizanStore(t.store);
      const { result, unmount } = await renderHook(() => useToday());
      expect(result.current).toBe('2026-12-01');
      t.setNow('2026-12-02', '00:00');
      await act(async () => {
        jest.advanceTimersByTime(61_000);
      });
      expect(result.current).toBe('2026-12-02');
      await unmount();
    } finally {
      jest.useRealTimers();
    }
  });

  it('useMonthReview reads any period', async () => {
    const t = onboarded(['salah']);
    t.store.getState().logDone(habitId(t, 'salah'), 2);
    bindMizanStore(t.store);
    const { result } = await renderHook(() => useMonthReview('2026-12'));
    expect(result.current.label).toBe('December 2026');
    expect(result.current.marbles).toHaveLength(2);
  });
});

(nodeSqliteAvailable ? describe : describe.skip)('store over SQLite', () => {
  it('runs the daily flow and survives a reload from disk', async () => {
    const client = openNodeSqlite();
    migrate(client);
    const repo = createSqliteRepository(client);
    const t = makeTestStore('2026-12-01', repo);
    t.store.getState().completeOnboarding({ presetKeys: ['salah', 'smoking'], settings: { name: 'Bilal' } });
    const salah = habitId(t, 'salah');
    t.store.getState().logDone(salah, 2);
    const slip = t.store.getState().logSlipped(habitId(t, 'smoking')).log;
    t.store.getState().makeTawbah(slip.id);
    t.store.getState().undoToday(salah);

    // A second store over the same database sees exactly the same state.
    const reloaded = makeTestStore('2026-12-01', createSqliteRepository(client)).store.getState();
    const s = t.store.getState();
    expect(reloaded.habits).toEqual(s.habits);
    expect(reloaded.logs).toEqual(s.logs);
    expect(reloaded.settings).toEqual(s.settings);
    expect(reloaded.jars).toEqual(s.jars);
  });
});
