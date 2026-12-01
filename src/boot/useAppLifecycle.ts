import { useEffect } from 'react';
import { AppState } from 'react-native';
import { refreshNotificationsNow } from '../notifications/sync';
import type { MizanStore } from '../store/types';
import { watchStoreForReminders } from './notifications';

/**
 * App-wide upkeep while the UI is alive:
 * - on open and on every return to the foreground, re-read the clock (so the
 *   first open after midnight rolls the day over and seals a finished month)
 *   and re-plan the rolling 7-day reminder schedule;
 * - re-plan reminders (debounced) whenever habits, logs, settings or excused
 *   periods change.
 */
export function useAppLifecycle(store: MizanStore | null): void {
  useEffect(() => {
    if (!store) return;
    const wake = () => {
      try {
        store.getState().refreshToday();
      } catch {
        // A failed clock check must never take the app down; useToday retries.
      }
      refreshNotificationsNow();
    };
    wake();
    const unwatch = watchStoreForReminders(store);
    let last = AppState.currentState;
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active' && last !== 'active') wake();
      last = next;
    });
    return () => {
      unwatch();
      sub.remove();
    };
  }, [store]);
}
