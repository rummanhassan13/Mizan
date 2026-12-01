import { base64Decode, base64Encode, constantTimeEqual, utf8Encode } from './crypto/encoding';
import { defaultCryptoDeps } from './crypto/runtime';
import type { CryptoDeps, ScryptParams } from './crypto/types';

/**
 * App-lock PIN hashing. The PIN is never stored: only a random salt and a
 * scrypt hash, kept in secure storage. The cost is lower than for backups
 * because it runs on every unlock; the back-off in lockPolicy.ts and the
 * device keystore protect the short PIN.
 */

export const PIN_MIN_LENGTH = 4;
export const PIN_MAX_LENGTH = 6;

/** About half a second on a mid-range phone. */
export const PIN_SCRYPT: ScryptParams = { N: 2 ** 13, r: 8, p: 1 };

export interface PinRecord {
  v: 1;
  kdf: 'scrypt';
  N: number;
  r: number;
  p: number;
  /** base64, 16 bytes */
  salt: string;
  /** base64, 32 bytes */
  hash: string;
}

/** True for 4 to 6 ASCII digits. */
export function isValidPin(pin: string): boolean {
  return new RegExp(`^[0-9]{${PIN_MIN_LENGTH},${PIN_MAX_LENGTH}}$`).test(pin);
}

/** Hashes a PIN with a fresh salt. Throws if the PIN isn't 4–6 digits. */
export async function hashPin(pin: string, deps: CryptoDeps = defaultCryptoDeps(), params: ScryptParams = PIN_SCRYPT): Promise<PinRecord> {
  if (!isValidPin(pin)) throw new Error('A PIN is 4 to 6 digits.');
  const salt = deps.randomBytes(16);
  const hash = await deps.backend.scrypt(utf8Encode(pin), salt, { ...params, dkLen: 32 });
  return { v: 1, kdf: 'scrypt', N: params.N, r: params.r, p: params.p, salt: base64Encode(salt), hash: base64Encode(hash) };
}

/** True when `value` looks like a stored PinRecord. */
export function isPinRecord(value: unknown): value is PinRecord {
  if (typeof value !== 'object' || value === null) return false;
  const r = value as Record<string, unknown>;
  return (
    r.v === 1 &&
    r.kdf === 'scrypt' &&
    typeof r.N === 'number' &&
    typeof r.r === 'number' &&
    typeof r.p === 'number' &&
    typeof r.salt === 'string' &&
    typeof r.hash === 'string'
  );
}

/** Checks a PIN against a stored record in constant time. */
export async function verifyPinHash(pin: string, record: PinRecord, deps: CryptoDeps = defaultCryptoDeps()): Promise<boolean> {
  if (!isValidPin(pin)) return false;
  const expected = base64Decode(record.hash);
  const actual = await deps.backend.scrypt(utf8Encode(pin), base64Decode(record.salt), {
    N: record.N,
    r: record.r,
    p: record.p,
    dkLen: expected.length,
  });
  return constantTimeEqual(actual, expected);
}
