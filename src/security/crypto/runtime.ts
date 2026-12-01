import type { CryptoDeps } from './types';

/**
 * Production crypto dependencies, loaded lazily: @noble ships as ES modules,
 * and loading it only when crypto actually runs keeps every screen that merely
 * imports src/security testable in Jest.
 */

let cached: CryptoDeps | null = null;
let override: CryptoDeps | null = null;

/** The crypto backend and RNG used when a function is called without `deps`. */
export function defaultCryptoDeps(): CryptoDeps {
  if (override) return override;
  if (!cached) {
    const { nobleBackend } = require('./nobleBackend') as typeof import('./nobleBackend');
    const { getRandomBytes } = require('expo-crypto') as typeof import('expo-crypto');
    cached = { backend: nobleBackend, randomBytes: (n) => getRandomBytes(n) };
  }
  return cached;
}

/** Replaces the default crypto dependencies (tests only); pass null to restore. */
export function setDefaultCryptoDeps(deps: CryptoDeps | null): void {
  override = deps;
}
