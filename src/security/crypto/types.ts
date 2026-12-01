/**
 * The cryptographic primitives the security module needs, behind an interface
 * so tests (and a future native implementation) can swap them in.
 * Production uses @noble/hashes scrypt and @noble/ciphers AES-256-GCM.
 */

export interface ScryptParams {
  /** CPU/memory cost; a power of two. */
  N: number;
  /** Block size. */
  r: number;
  /** Parallelism. */
  p: number;
}

export interface CryptoBackend {
  /** scrypt (RFC 7914) producing `dkLen` bytes. May report progress from 0 to 1. */
  scrypt(
    password: Uint8Array,
    salt: Uint8Array,
    params: ScryptParams & { dkLen: number },
    onProgress?: (fraction: number) => void,
  ): Promise<Uint8Array>;
  /** AES-256-GCM encryption; returns ciphertext followed by the 16-byte tag. */
  aesGcmEncrypt(key: Uint8Array, iv: Uint8Array, plaintext: Uint8Array, aad: Uint8Array): Uint8Array;
  /** AES-256-GCM decryption of ciphertext||tag; throws if authentication fails. */
  aesGcmDecrypt(key: Uint8Array, iv: Uint8Array, sealed: Uint8Array, aad: Uint8Array): Uint8Array;
}

/** Cryptographically secure random bytes. */
export type RandomBytes = (length: number) => Uint8Array;

/** Everything the crypto functions need; inject a test implementation in Jest. */
export interface CryptoDeps {
  backend: CryptoBackend;
  randomBytes: RandomBytes;
}
