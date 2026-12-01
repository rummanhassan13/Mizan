import { createContext, useContext } from 'react';

/**
 * Whether the app's content can be seen: not hidden by the lock screen, the
 * privacy cover (app switcher) or the first lock check. `LockGate` provides
 * it around its children; outside a gate the content is always uncovered.
 */
export const AppUncoveredContext = createContext<boolean>(true);

/** True while nothing from `LockGate` covers the app (not checking, not locked, not covered). */
export function useAppUncovered(): boolean {
  return useContext(AppUncoveredContext);
}
