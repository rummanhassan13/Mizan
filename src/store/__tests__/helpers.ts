import { createMemoryRepository } from '../../db/memoryRepo';
import type { Repository } from '../../db/repository';
import { createMizanStore } from '../createStore';
import type { MizanStore } from '../types';

/** A store over an in-memory repository with a clock the test controls. */
export interface TestStore {
  store: MizanStore;
  repo: Repository;
  /** Moves the clock to a local date and time (defaults to noon). */
  setNow(date: string, time?: string): void;
  /** Moves the clock forward by whole days, keeping the time. */
  advanceDays(days: number): void;
}

export function makeTestStore(start = '2026-12-01', repo: Repository = createMemoryRepository()): TestStore {
  let now = localDate(start, '12:00');
  let seq = 0;
  const store = createMizanStore({
    repo,
    now: () => new Date(now.getTime()),
    newId: () => `id${++seq}`,
  });
  store.getState().init();
  return {
    store,
    repo,
    setNow(date, time = '12:00') {
      now = localDate(date, time);
    },
    advanceDays(days) {
      now = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, now.getHours(), now.getMinutes());
    },
  };
}

function localDate(date: string, time: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0);
}

/** A store that has finished onboarding with the given presets. */
export function onboarded(presetKeys: string[] = ['salah', 'water', 'backbiting'], start = '2026-12-01'): TestStore {
  const t = makeTestStore(start);
  t.store.getState().completeOnboarding({ presetKeys, settings: { name: 'Amina', countryCode: 'PK' } });
  return t;
}

/** Id of the habit created from a preset. */
export function habitId(t: TestStore, presetKey: string): string {
  const h = t.store.getState().habits.find((x) => x.presetKey === presetKey);
  if (!h) throw new Error(`no habit for preset ${presetKey}`);
  return h.id;
}
