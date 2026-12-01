import { base64Decode, base64Encode, utf8Decode, utf8Encode } from './crypto/encoding';
import { defaultCryptoDeps } from './crypto/runtime';
import type { CryptoDeps, ScryptParams } from './crypto/types';

/**
 * Passphrase encryption for backups: scrypt derives a 256-bit key from the
 * passphrase, AES-256-GCM encrypts and authenticates the JSON. The result is a
 * small versioned JSON envelope that can be decrypted on any device.
 */

export const ENVELOPE_FORMAT = 'mizan-encrypted-backup';
export const ENVELOPE_VERSION = 1;

/** Mobile-friendly scrypt cost: 32 MiB of memory, a second or two on a mid-range phone. */
export const BACKUP_SCRYPT: ScryptParams = { N: 2 ** 15, r: 8, p: 1 };

/** Shortest passphrase encryptBackup accepts. */
export const MIN_PASSPHRASE_LENGTH = 8;

const SALT_BYTES = 16;
const IV_BYTES = 12;
const KEY_BYTES = 32;
const TAG_BYTES = 16;

export interface BackupEnvelope {
  format: typeof ENVELOPE_FORMAT;
  v: typeof ENVELOPE_VERSION;
  kdf: 'scrypt';
  N: number;
  r: number;
  p: number;
  cipher: 'aes-256-gcm';
  /** base64 */
  salt: string;
  /** base64, 12 bytes */
  iv: string;
  /** base64 of ciphertext followed by the 16-byte GCM tag */
  ciphertext: string;
}

export type BackupCryptoErrorCode =
  | 'weak_passphrase'
  | 'not_a_backup'
  | 'unsupported_version'
  | 'damaged'
  | 'wrong_passphrase_or_damaged'
  /** The picked file couldn't be read at all (moved, cloud-only, permission). */
  | 'unreadable'
  /** The phone has no share sheet to hand the exported file to. */
  | 'share_unavailable';

const MESSAGES: Record<BackupCryptoErrorCode, string> = {
  weak_passphrase: `Use a passphrase of at least ${MIN_PASSPHRASE_LENGTH} characters.`,
  not_a_backup: "This file isn't a Mizan backup.",
  unsupported_version: 'This backup was made by a newer version of Mizan. Update the app and try again.',
  damaged: 'This backup file is damaged and cannot be opened.',
  wrong_passphrase_or_damaged: "That passphrase doesn't open this backup. Check it and try again. If it's right, the file may be damaged.",
  unreadable: "This file couldn't be opened. Try picking it again.",
  share_unavailable: "Sharing isn't available on this phone, so the backup couldn't be saved.",
};

/** A backup could not be encrypted or opened. `message` is safe to show the user. */
export class BackupCryptoError extends Error {
  readonly code: BackupCryptoErrorCode;
  constructor(code: BackupCryptoErrorCode) {
    super(MESSAGES[code]);
    this.name = 'BackupCryptoError';
    this.code = code;
  }
}

export interface CryptoCallOptions {
  /** Crypto backend and RNG; defaults to @noble + expo-crypto. */
  deps?: CryptoDeps;
  /** Key-derivation progress from 0 to 1, for a progress bar. */
  onProgress?: (fraction: number) => void;
}

export interface EncryptOptions extends CryptoCallOptions {
  /** Override the scrypt cost (tests use a small N). */
  scrypt?: ScryptParams;
}

/** Why a passphrase can't be used, or null if it's fine. For live form validation. */
export function passphraseIssue(passphrase: string): 'too_short' | null {
  return passphrase.normalize('NFKC').length < MIN_PASSPHRASE_LENGTH ? 'too_short' : null;
}

/** The same passphrase typed on different keyboards gives the same bytes. */
const passphraseBytes = (passphrase: string) => utf8Encode(passphrase.normalize('NFKC'));

/** Binds the header to the ciphertext, so no field can be swapped unnoticed. */
function headerAad(e: Omit<BackupEnvelope, 'ciphertext'>): Uint8Array {
  return utf8Encode([e.format, e.v, e.kdf, e.N, e.r, e.p, e.cipher, e.salt, e.iv].join('|'));
}

/** Encrypts a JSON string with a passphrase and returns the envelope. */
export async function encryptBackup(json: string, passphrase: string, options: EncryptOptions = {}): Promise<BackupEnvelope> {
  if (passphraseIssue(passphrase)) throw new BackupCryptoError('weak_passphrase');
  const { backend, randomBytes } = options.deps ?? defaultCryptoDeps();
  const params = options.scrypt ?? BACKUP_SCRYPT;
  const salt = randomBytes(SALT_BYTES);
  const iv = randomBytes(IV_BYTES);
  const key = await backend.scrypt(passphraseBytes(passphrase), salt, { ...params, dkLen: KEY_BYTES }, options.onProgress);
  const header: Omit<BackupEnvelope, 'ciphertext'> = {
    format: ENVELOPE_FORMAT,
    v: ENVELOPE_VERSION,
    kdf: 'scrypt',
    N: params.N,
    r: params.r,
    p: params.p,
    cipher: 'aes-256-gcm',
    salt: base64Encode(salt),
    iv: base64Encode(iv),
  };
  const sealed = backend.aesGcmEncrypt(key, iv, utf8Encode(json), headerAad(header));
  key.fill(0);
  return { ...header, ciphertext: base64Encode(sealed) };
}

const isPowerOfTwo = (n: number) => Number.isInteger(n) && n > 1 && (n & (n - 1)) === 0;

/** Most memory an imported file may ask scrypt for (128 * r * N bytes): double the app's own 32 MiB. */
export const MAX_SCRYPT_MEMORY = 64 * 1024 * 1024;
/** Most work (N * r * p) an imported file may ask for: 4 times the app's own setting. */
export const MAX_SCRYPT_WORK = 2 ** 20;

/**
 * Checks an unknown value (parsed file contents) is a well-formed envelope.
 * Cost parameters are bounded so a hostile file can't make the phone run out
 * of memory.
 */
export function parseEnvelope(input: unknown): BackupEnvelope {
  let value = input;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      throw new BackupCryptoError('not_a_backup');
    }
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new BackupCryptoError('not_a_backup');
  const e = value as Record<string, unknown>;
  if (e.format !== ENVELOPE_FORMAT) throw new BackupCryptoError('not_a_backup');
  if (typeof e.v !== 'number' || e.v > ENVELOPE_VERSION) throw new BackupCryptoError('unsupported_version');
  if (e.v !== ENVELOPE_VERSION || e.kdf !== 'scrypt' || e.cipher !== 'aes-256-gcm') throw new BackupCryptoError('unsupported_version');
  const N = e.N as number;
  const r = e.r as number;
  const p = e.p as number;
  if (!isPowerOfTwo(N) || N < 2 ** 10 || N > 2 ** 20) throw new BackupCryptoError('damaged');
  if (!Number.isInteger(r) || r < 1 || r > 16 || !Number.isInteger(p) || p < 1 || p > 4) throw new BackupCryptoError('damaged');
  // Each parameter can be in range while their product still needs gigabytes; bound the real cost.
  if (128 * r * N > MAX_SCRYPT_MEMORY || N * r * p > MAX_SCRYPT_WORK) throw new BackupCryptoError('damaged');
  if (typeof e.salt !== 'string' || typeof e.iv !== 'string' || typeof e.ciphertext !== 'string') {
    throw new BackupCryptoError('damaged');
  }
  try {
    const salt = base64Decode(e.salt);
    const iv = base64Decode(e.iv);
    const ct = base64Decode(e.ciphertext);
    if (salt.length < SALT_BYTES || salt.length > 64 || iv.length !== IV_BYTES || ct.length < TAG_BYTES) {
      throw new Error('bad lengths');
    }
  } catch {
    throw new BackupCryptoError('damaged');
  }
  return {
    format: ENVELOPE_FORMAT,
    v: ENVELOPE_VERSION,
    kdf: 'scrypt',
    N,
    r,
    p,
    cipher: 'aes-256-gcm',
    salt: e.salt,
    iv: e.iv,
    ciphertext: e.ciphertext,
  };
}

/**
 * Decrypts an envelope (object or JSON text) and returns the original JSON
 * string. Throws BackupCryptoError: 'wrong_passphrase_or_damaged' when the
 * passphrase is wrong or the file was altered (GCM can't tell these apart),
 * 'not_a_backup', 'unsupported_version' or 'damaged' for malformed files.
 */
export async function decryptBackup(
  envelope: BackupEnvelope | string | unknown,
  passphrase: string,
  options: CryptoCallOptions = {},
): Promise<string> {
  const e = parseEnvelope(envelope);
  const { backend } = options.deps ?? defaultCryptoDeps();
  const salt = base64Decode(e.salt);
  const iv = base64Decode(e.iv);
  const key = await backend.scrypt(passphraseBytes(passphrase), salt, { N: e.N, r: e.r, p: e.p, dkLen: KEY_BYTES }, options.onProgress);
  const { ciphertext, ...header } = e;
  let plain: Uint8Array;
  try {
    plain = backend.aesGcmDecrypt(key, iv, base64Decode(ciphertext), headerAad(header));
  } catch {
    throw new BackupCryptoError('wrong_passphrase_or_damaged');
  } finally {
    key.fill(0);
  }
  try {
    return utf8Decode(plain);
  } catch {
    throw new BackupCryptoError('damaged');
  }
}
