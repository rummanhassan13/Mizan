import { clearBackupExports } from './backupFile';
import { notifyLockConfigChanged } from './lockController';
import { secureStorage, SECURE_KEYS } from './storage';

/**
 * Removes everything the security module keeps: every secure-store key it owns
 * (PIN hash, lock preferences, wrong-PIN back-off, remembered backup
 * passphrase) and any exported backup files left in the cache. The store's own
 * deleteEverything() wipes the database; call both.
 *
 * Tries every key even if one fails, then throws the first error.
 */
export async function deleteEverything(): Promise<void> {
  const storage = secureStorage();
  const errors: unknown[] = [];
  for (const key of Object.values(SECURE_KEYS)) {
    try {
      await storage.deleteItem(key);
    } catch (e) {
      errors.push(e);
    }
  }
  await clearBackupExports();
  notifyLockConfigChanged();
  if (errors.length > 0) throw errors[0];
}
