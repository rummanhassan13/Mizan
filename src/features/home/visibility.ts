import { useIsFocused } from 'expo-router';
import { useSyncExternalStore } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useAppUncovered } from '../../security/uncovered';

/** Whether an AppState status means the user can see the app. */
export function isForegroundStatus(status: AppStateStatus | string | null | undefined): boolean {
  // 'unknown' (iOS, before the first report) counts as visible: it is the launch state.
  return status !== 'background' && status !== 'inactive';
}

function subscribe(onChange: () => void): () => void {
  const sub = AppState.addEventListener('change', onChange);
  return () => sub.remove();
}

const snapshot = () => isForegroundStatus(AppState.currentState);

/** True while the app is in the foreground (not backgrounded, not behind the app switcher). */
export function useAppInForeground(): boolean {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/**
 * True when a screen's moments (the month-end seal) can actually be seen:
 * its route is focused, the app is in the foreground and the app lock (or
 * its privacy cover) isn't over it. Moments wait for this instead of playing
 * behind another tab, behind the lock screen or while the app is away.
 */
export function useScreenVisible(): boolean {
  const focused = useIsFocused();
  const foreground = useAppInForeground();
  const uncovered = useAppUncovered();
  return focused && foreground && uncovered;
}
