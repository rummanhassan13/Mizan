import { BackupCryptoError } from '../../security/backupCrypto';

/** What went wrong with a backup, in terms the screen turns into calm copy. */
export type BackupProblem =
  | 'wrongPassphrase'
  | 'invalidFile'
  | 'newerVersion'
  | 'damaged'
  | 'unreadable'
  | 'shareUnavailable'
  | 'weakPassphrase'
  | 'invalidData'
  | 'unknown';

/**
 * Classifies an error from exportBackupFile / readBackupFile / the store's
 * importBackup (which throws `BackupError` for data that isn't a valid backup).
 */
export function backupProblem(error: unknown): BackupProblem {
  if (error instanceof BackupCryptoError) {
    switch (error.code) {
      case 'wrong_passphrase_or_damaged':
        return 'wrongPassphrase';
      case 'not_a_backup':
        return 'invalidFile';
      case 'unsupported_version':
        return 'newerVersion';
      case 'damaged':
        return 'damaged';
      case 'unreadable':
        return 'unreadable';
      case 'share_unavailable':
        return 'shareUnavailable';
      case 'weak_passphrase':
        return 'weakPassphrase';
    }
  }
  if (error instanceof Error && error.name === 'BackupError') return 'invalidData';
  return 'unknown';
}
