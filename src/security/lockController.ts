import { shouldLockOnReturn } from './lockPolicy';

/**
 * The live locked/unlocked state, as a pure reducer (LockGate drives it from
 * AppState), plus two tiny module-level signals:
 * - app suspension: while Mizan itself opens another screen (share sheet,
 *   file picker), leaving the app doesn't count towards the lock timeout
 *   (up to SUSPENDED_GRACE_MS);
 * - config changes: settings tell the gate when the PIN or preferences change.
 * No React or native imports, so it is fully unit-tested.
 */

export interface LockState {
  locked: boolean;
  /** When the app went to the background, or null while in the foreground. */
  backgroundedAt: number | null;
  /** Whether the app had opened another screen itself when it went to the background. */
  suspendedAtBackground: boolean;
}

export const INITIAL_LOCK_STATE: LockState = { locked: false, backgroundedAt: null, suspendedAtBackground: false };

export type LockEvent =
  /** Lock config loaded or changed. A cold start locks when a PIN is set. */
  | { type: 'configured'; enabled: boolean; coldStart: boolean }
  | { type: 'background'; now: number; suspended: boolean }
  | { type: 'foreground'; now: number; enabled: boolean; timeoutMs: number }
  | { type: 'unlock' }
  /** Lock immediately (e.g. a "lock now" action). */
  | { type: 'lock'; enabled: boolean };

export function lockReducer(state: LockState, event: LockEvent): LockState {
  switch (event.type) {
    case 'configured':
      if (!event.enabled) return { ...state, locked: false };
      return event.coldStart ? { ...state, locked: true } : state;
    case 'background':
      // Keep the first time it left: an 'inactive' → 'background' sequence must not restart the clock.
      if (state.backgroundedAt != null) return state;
      return { ...state, backgroundedAt: event.now, suspendedAtBackground: event.suspended };
    case 'foreground': {
      const lockNow =
        event.enabled &&
        shouldLockOnReturn({
          backgroundedAt: state.backgroundedAt,
          now: event.now,
          timeoutMs: event.timeoutMs,
          suspended: state.suspendedAtBackground,
        });
      return { locked: event.enabled && (state.locked || lockNow), backgroundedAt: null, suspendedAtBackground: false };
    }
    case 'unlock':
      return { ...state, locked: false };
    case 'lock':
      return event.enabled ? { ...state, locked: true } : state;
    default:
      return state;
  }
}

// ---- App suspension (share sheet, file picker) ----

let suspendDepth = 0;

/** True while Mizan has opened another screen itself. */
export function isAppSuspended(): boolean {
  return suspendDepth > 0;
}

/** Marks the app as suspended; call the returned function once when done. */
export function beginAppSuspension(): () => void {
  suspendDepth += 1;
  let ended = false;
  return () => {
    if (ended) return;
    ended = true;
    suspendDepth = Math.max(0, suspendDepth - 1);
  };
}

/** Runs `fn` (which opens a share sheet, picker…) with the app marked suspended. */
export async function withAppSuspended<T>(fn: () => Promise<T>): Promise<T> {
  const end = beginAppSuspension();
  try {
    return await fn();
  } finally {
    end();
  }
}

// ---- Config change signal ----

type Listener = () => void;
const listeners = new Set<Listener>();

/** Subscribes to PIN/preference changes; returns an unsubscribe function. */
export function onLockConfigChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Tells the lock gate to re-read the PIN and preferences. */
export function notifyLockConfigChanged(): void {
  for (const l of [...listeners]) {
    try {
      l();
    } catch {
      // A listener's failure must not stop the others.
    }
  }
}

/** Test helper: resets module state. */
export function resetLockControllerForTests(): void {
  suspendDepth = 0;
  listeners.clear();
}
