import {
  attemptsBeforeLockout,
  DEFAULT_LOCK_TIMEOUT_MS,
  lockoutMsAfter,
  NO_ATTEMPTS,
  normaliseAttempts,
  normaliseLockSettings,
  recordFailedAttempt,
  remainingLockoutMs,
  shouldLockOnReturn,
  SUSPENDED_GRACE_MS,
} from '../lockPolicy';

describe('lock policy', () => {
  test('locks on return only after the timeout', () => {
    expect(shouldLockOnReturn({ backgroundedAt: null, now: 10, timeoutMs: 0 })).toBe(false);
    expect(shouldLockOnReturn({ backgroundedAt: 0, now: 59_999, timeoutMs: 60_000 })).toBe(false);
    expect(shouldLockOnReturn({ backgroundedAt: 0, now: 60_000, timeoutMs: 60_000 })).toBe(true);
    expect(shouldLockOnReturn({ backgroundedAt: 0, now: 0, timeoutMs: 0 })).toBe(true);
  });

  test('a clock that went backwards locks', () => {
    expect(shouldLockOnReturn({ backgroundedAt: 1000, now: 10, timeoutMs: 60_000 })).toBe(true);
  });

  test('share sheet or picker opened by the app gets a longer grace', () => {
    expect(shouldLockOnReturn({ backgroundedAt: 0, now: 5 * 60_000, timeoutMs: 0, suspended: true })).toBe(false);
    expect(shouldLockOnReturn({ backgroundedAt: 0, now: SUSPENDED_GRACE_MS, timeoutMs: 0, suspended: true })).toBe(true);
  });

  test('wrong-PIN back-off grows and caps at 15 minutes', () => {
    expect([1, 4, 5, 6, 7, 8, 20].map(lockoutMsAfter)).toEqual([0, 0, 30_000, 60_000, 300_000, 900_000, 900_000]);
    let s = NO_ATTEMPTS;
    for (let i = 0; i < 5; i++) s = recordFailedAttempt(s, 100);
    expect(s).toEqual({ failed: 5, lockedUntil: 30_100 });
    expect(remainingLockoutMs(s, 10_100)).toBe(20_000);
    expect(remainingLockoutMs(s, 40_000)).toBe(0);
    expect(attemptsBeforeLockout(NO_ATTEMPTS)).toBe(5);
    expect(attemptsBeforeLockout(s)).toBe(1);
  });

  test('normalises stored values defensively', () => {
    expect(normaliseLockSettings(null)).toEqual({ timeoutMs: DEFAULT_LOCK_TIMEOUT_MS, biometrics: false });
    expect(normaliseLockSettings({ timeoutMs: -5, biometrics: 'yes' })).toEqual({ timeoutMs: DEFAULT_LOCK_TIMEOUT_MS, biometrics: false });
    expect(normaliseLockSettings({ timeoutMs: 0, biometrics: true })).toEqual({ timeoutMs: 0, biometrics: true });
    expect(normaliseAttempts('junk')).toEqual(NO_ATTEMPTS);
    expect(normaliseAttempts({ failed: 2.7, lockedUntil: 5 })).toEqual({ failed: 2, lockedUntil: 5 });
  });
});
