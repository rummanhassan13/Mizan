/**
 * Pure rules for when the app locks and how wrong PINs slow down guessing.
 * Times are epoch milliseconds, passed in so the rules are testable.
 */

/** Auto-lock choices offered in settings: immediately, 1, 5 or 15 minutes. */
export const LOCK_TIMEOUT_OPTIONS_MS: readonly number[] = [0, 60_000, 5 * 60_000, 15 * 60_000];
export const DEFAULT_LOCK_TIMEOUT_MS = 60_000;

/**
 * While the app itself opens another screen (share sheet, file picker,
 * biometric prompt), leaving it doesn't count unless it lasts this long.
 */
export const SUSPENDED_GRACE_MS = 10 * 60_000;

/** Wrong PINs allowed before the first wait. */
export const FREE_ATTEMPTS = 5;

export interface LockSettings {
  /** How long the app may sit in the background before it locks again. */
  timeoutMs: number;
  /** Offer fingerprint/face unlock on the lock screen. */
  biometrics: boolean;
}

export const DEFAULT_LOCK_SETTINGS: LockSettings = { timeoutMs: DEFAULT_LOCK_TIMEOUT_MS, biometrics: false };

/** Coerces stored settings, falling back to defaults for anything unexpected. */
export function normaliseLockSettings(value: unknown): LockSettings {
  const v = (typeof value === 'object' && value !== null ? value : {}) as Partial<LockSettings>;
  const timeoutMs =
    typeof v.timeoutMs === 'number' && Number.isFinite(v.timeoutMs) && v.timeoutMs >= 0 ? v.timeoutMs : DEFAULT_LOCK_TIMEOUT_MS;
  return { timeoutMs, biometrics: v.biometrics === true };
}

export interface ReturnCheck {
  /** When the app went to the background, or null if it hasn't. */
  backgroundedAt: number | null;
  now: number;
  timeoutMs: number;
  /** True while the app itself opened another screen. */
  suspended?: boolean;
}

/**
 * Whether to lock when the app comes back to the foreground. A clock that
 * moved backwards locks too, since the elapsed time can't be trusted.
 */
export function shouldLockOnReturn({ backgroundedAt, now, timeoutMs, suspended = false }: ReturnCheck): boolean {
  if (backgroundedAt == null) return false;
  const away = now - backgroundedAt;
  if (away < 0) return true;
  const limit = suspended ? Math.max(timeoutMs, SUSPENDED_GRACE_MS) : timeoutMs;
  return away >= limit;
}

export interface AttemptState {
  /** Wrong PINs in a row. */
  failed: number;
  /** No PIN is accepted before this time. */
  lockedUntil: number | null;
}

export const NO_ATTEMPTS: AttemptState = { failed: 0, lockedUntil: null };

/** Wait imposed after the n-th wrong PIN in a row: none for the first five, then 30 s, 1, 5 and 15 minutes. */
export function lockoutMsAfter(failed: number): number {
  if (failed < FREE_ATTEMPTS) return 0;
  const steps = [30_000, 60_000, 5 * 60_000];
  return steps[failed - FREE_ATTEMPTS] ?? 15 * 60_000;
}

export function recordFailedAttempt(state: AttemptState, now: number): AttemptState {
  const failed = state.failed + 1;
  const wait = lockoutMsAfter(failed);
  return { failed, lockedUntil: wait > 0 ? now + wait : null };
}

/** Milliseconds left before another PIN can be tried (0 when free). */
export function remainingLockoutMs(state: AttemptState, now: number): number {
  return state.lockedUntil == null ? 0 : Math.max(0, state.lockedUntil - now);
}

/** Wrong PINs left before the next wait begins. */
export function attemptsBeforeLockout(state: AttemptState): number {
  return state.failed < FREE_ATTEMPTS ? FREE_ATTEMPTS - state.failed : 1;
}

/** Coerces stored attempt state. */
export function normaliseAttempts(value: unknown): AttemptState {
  const v = (typeof value === 'object' && value !== null ? value : {}) as Partial<AttemptState>;
  return {
    failed: typeof v.failed === 'number' && v.failed >= 0 ? Math.floor(v.failed) : 0,
    lockedUntil: typeof v.lockedUntil === 'number' ? v.lockedUntil : null,
  };
}
