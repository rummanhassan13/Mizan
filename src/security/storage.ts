import * as SecureStore from 'expo-secure-store';

/**
 * Keys this module owns in expo-secure-store (Android Keystore / iOS Keychain).
 * deleteEverything() removes all of them.
 */
export const SECURE_KEYS = {
  /** Salted scrypt hash of the app-lock PIN (JSON PinRecord). */
  pin: 'mizan.lock.pin',
  /** Lock preferences: auto-lock timeout and biometric opt-in (JSON). */
  lockSettings: 'mizan.lock.settings',
  /** Failed PIN attempts and lockout end, so a restart doesn't reset the back-off (JSON). */
  lockAttempts: 'mizan.lock.attempts',
  /** Backup passphrase, only when the user opts in to remembering it. */
  backupPassphrase: 'mizan.backup.passphrase',
} as const;

export type SecureKey = (typeof SECURE_KEYS)[keyof typeof SECURE_KEYS];

/** Minimal async key-value store; expo-secure-store in the app, in-memory in tests. */
export interface SecureStorage {
  getItem(key: SecureKey): Promise<string | null>;
  setItem(key: SecureKey, value: string): Promise<void>;
  deleteItem(key: SecureKey): Promise<void>;
}

/** expo-secure-store; on iOS readable only while the device is unlocked and never synced off it. */
export const expoSecureStorage: SecureStorage = {
  getItem: (key) => SecureStore.getItemAsync(key, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }),
  setItem: (key, value) => SecureStore.setItemAsync(key, value, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }),
  deleteItem: (key) => SecureStore.deleteItemAsync(key, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }),
};

/** An in-memory SecureStorage, for tests and previews. */
export function createMemorySecureStorage(initial: Partial<Record<SecureKey, string>> = {}): SecureStorage & {
  snapshot(): Partial<Record<SecureKey, string>>;
} {
  const map = new Map<SecureKey, string>(Object.entries(initial) as [SecureKey, string][]);
  return {
    getItem: async (key) => map.get(key) ?? null,
    setItem: async (key, value) => {
      map.set(key, value);
    },
    deleteItem: async (key) => {
      map.delete(key);
    },
    snapshot: () => Object.fromEntries(map) as Partial<Record<SecureKey, string>>,
  };
}

let current: SecureStorage = expoSecureStorage;

/** The storage the security module uses. */
export function secureStorage(): SecureStorage {
  return current;
}

/** Swaps the storage (tests, previews); pass null to restore expo-secure-store. */
export function setSecureStorage(storage: SecureStorage | null): void {
  current = storage ?? expoSecureStorage;
}

/** Reads and parses a JSON value, treating unreadable data as absent. */
export async function readJson<T>(key: SecureKey): Promise<T | null> {
  const raw = await current.getItem(key);
  if (raw == null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function writeJson(key: SecureKey, value: unknown): Promise<void> {
  await current.setItem(key, JSON.stringify(value));
}
