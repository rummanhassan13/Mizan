import { defaultCryptoDeps } from './crypto/runtime';
import type { CryptoDeps } from './crypto/types';
import {
  attemptsBeforeLockout,
  DEFAULT_LOCK_SETTINGS,
  NO_ATTEMPTS,
  normaliseAttempts,
  normaliseLockSettings,
  recordFailedAttempt,
  remainingLockoutMs,
  type AttemptState,
  type LockSettings,
} from './lockPolicy';
import { notifyLockConfigChanged } from './lockController';
import { hashPin, isPinRecord, isValidPin, verifyPinHash, type PinRecord } from './pin';
import { readJson, secureStorage, SECURE_KEYS, writeJson } from './storage';

/**
 * Persistent app-lock settings: the PIN hash, preferences and the wrong-PIN
 * back-off, all in secure storage. The lock is on exactly when a PIN is set.
 * For the live locked/unlocked state, see lockController.ts.
 */

async function readPinRecord(): Promise<PinRecord | null> {
  const value = await readJson<unknown>(SECURE_KEYS.pin);
  return isPinRecord(value) ? value : null;
}

/** True when a PIN is set, i.e. the app lock is on. */
export async function isLockEnabled(): Promise<boolean> {
  return (await readPinRecord()) != null;
}

/** Sets or replaces the PIN (4–6 digits), turning the app lock on. */
export async function setPin(pin: string, deps: CryptoDeps = defaultCryptoDeps()): Promise<void> {
  if (!isValidPin(pin)) throw new Error('A PIN is 4 to 6 digits.');
  const record = await hashPin(pin, deps);
  await writeJson(SECURE_KEYS.pin, record);
  await writeJson(SECURE_KEYS.lockAttempts, NO_ATTEMPTS);
  notifyLockConfigChanged();
}

/** Removes the PIN and lock preferences, turning the app lock off. */
export async function clearPin(): Promise<void> {
  const storage = secureStorage();
  await storage.deleteItem(SECURE_KEYS.pin);
  await storage.deleteItem(SECURE_KEYS.lockAttempts);
  await storage.deleteItem(SECURE_KEYS.lockSettings);
  notifyLockConfigChanged();
}

export type VerifyPinResult =
  | { ok: true }
  | {
      ok: false;
      /** 'wrong': try again; 'locked_out': wait retryInMs; 'not_set': no PIN exists. */
      reason: 'wrong' | 'locked_out' | 'not_set';
      /** Milliseconds until another attempt is accepted (0 when none). */
      retryInMs: number;
      /** Wrong PINs left before the next wait. */
      attemptsLeft: number;
    };

async function readAttempts(): Promise<AttemptState> {
  return normaliseAttempts(await readJson<unknown>(SECURE_KEYS.lockAttempts));
}

/**
 * Checks a PIN, applying the persistent back-off: after five wrong PINs in a
 * row each further try has to wait (30 s, 1 min, 5 min, then 15 min).
 * A correct PIN resets the count.
 */
export async function verifyPin(pin: string, now: number = Date.now(), deps: CryptoDeps = defaultCryptoDeps()): Promise<VerifyPinResult> {
  const record = await readPinRecord();
  if (!record) return { ok: false, reason: 'not_set', retryInMs: 0, attemptsLeft: 0 };
  const attempts = await readAttempts();
  const wait = remainingLockoutMs(attempts, now);
  if (wait > 0) return { ok: false, reason: 'locked_out', retryInMs: wait, attemptsLeft: 0 };
  if (await verifyPinHash(pin, record, deps)) {
    if (attempts.failed > 0) await writeJson(SECURE_KEYS.lockAttempts, NO_ATTEMPTS);
    return { ok: true };
  }
  const next = recordFailedAttempt(attempts, now);
  await writeJson(SECURE_KEYS.lockAttempts, next);
  const retryInMs = remainingLockoutMs(next, now);
  return { ok: false, reason: retryInMs > 0 ? 'locked_out' : 'wrong', retryInMs, attemptsLeft: retryInMs > 0 ? 0 : attemptsBeforeLockout(next) };
}

/** Milliseconds before the next PIN attempt is accepted (0 when free). */
export async function pinRetryInMs(now: number = Date.now()): Promise<number> {
  return remainingLockoutMs(await readAttempts(), now);
}

/** Clears the wrong-PIN count, e.g. after a successful biometric unlock. */
export async function resetPinAttempts(): Promise<void> {
  await writeJson(SECURE_KEYS.lockAttempts, NO_ATTEMPTS);
}

/** Auto-lock timeout and biometric preference. */
export async function getLockSettings(): Promise<LockSettings> {
  const stored = await readJson<unknown>(SECURE_KEYS.lockSettings);
  return stored == null ? DEFAULT_LOCK_SETTINGS : normaliseLockSettings(stored);
}

/** Updates lock preferences and returns the result. */
export async function updateLockSettings(patch: Partial<LockSettings>): Promise<LockSettings> {
  const next = normaliseLockSettings({ ...(await getLockSettings()), ...patch });
  await writeJson(SECURE_KEYS.lockSettings, next);
  notifyLockConfigChanged();
  return next;
}
