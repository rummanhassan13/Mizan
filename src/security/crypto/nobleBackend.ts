import { gcm } from '@noble/ciphers/aes.js';
import { scryptAsync } from '@noble/hashes/scrypt.js';
import type { CryptoBackend } from './types';

/**
 * Production crypto backend: audited pure-JS implementations from @noble.
 * scryptAsync yields to the event loop every few milliseconds so the UI keeps
 * animating while a key is derived.
 */
export const nobleBackend: CryptoBackend = {
  scrypt(password, salt, params, onProgress) {
    return scryptAsync(password, salt, {
      N: params.N,
      r: params.r,
      p: params.p,
      dkLen: params.dkLen,
      asyncTick: 16,
      onProgress,
    });
  },
  aesGcmEncrypt(key, iv, plaintext, aad) {
    return gcm(key, iv, aad).encrypt(plaintext);
  },
  aesGcmDecrypt(key, iv, sealed, aad) {
    return gcm(key, iv, aad).decrypt(sealed);
  },
};
