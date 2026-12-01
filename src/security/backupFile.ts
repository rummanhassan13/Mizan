import { BackupCryptoError, decryptBackup, encryptBackup, parseEnvelope, type EncryptOptions } from './backupCrypto';
import { withAppSuspended } from './lockController';

/**
 * Encrypted backup files (`.mizan`): export to the share sheet, pick a file,
 * read and decrypt it. The file is the JSON envelope from backupCrypto.ts;
 * nothing readable ever touches the disk. File access goes through a small
 * injectable interface so the logic is tested without native modules.
 */

export const BACKUP_FILE_EXTENSION = 'mizan';

/** A backup larger than this is not one of ours (the database is a few MB at most). */
export const MAX_BACKUP_FILE_BYTES = 64 * 1024 * 1024;

export interface PickedBackupFile {
  uri: string;
  name: string;
}

/** Native file operations; see backupFileIO.ts for the Expo implementation. */
export interface BackupFileIO {
  /** Writes `text` as a fresh export file named `name` and returns its uri. */
  writeExport(name: string, text: string): Promise<string>;
  /** Size in bytes, or null when unknown. */
  fileSize(uri: string): number | null;
  readText(uri: string): Promise<string>;
  canShare(): Promise<boolean>;
  share(uri: string, dialogTitle?: string): Promise<void>;
  /** Opens the system file picker; null when cancelled. */
  pick(): Promise<PickedBackupFile | null>;
  /** Removes exported files left in the cache. */
  clearExports(): Promise<void>;
}

let override: BackupFileIO | null = null;

function io(): BackupFileIO {
  if (override) return override;
  // Loaded lazily so screens and tests that only import the barrel don't pull in native file modules.
  return (require('./backupFileIO') as typeof import('./backupFileIO')).expoBackupFileIO;
}

/** Swaps the file layer (tests, previews); pass null to restore the Expo one. */
export function setBackupFileIO(next: BackupFileIO | null): void {
  override = next;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** "mizan-backup-2026-12-01.mizan", using the phone's local date. */
export function backupFileName(now: Date = new Date()): string {
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return `mizan-backup-${date}.${BACKUP_FILE_EXTENSION}`;
}

export interface ExportBackupOptions extends EncryptOptions {
  /** Title of the Android share sheet. */
  dialogTitle?: string;
  /** For the file name; defaults to now. */
  now?: Date;
}

/**
 * Encrypts `data` (JSON.stringify'd) with the passphrase, writes a `.mizan`
 * file to the cache and opens the share sheet so the user can save or send it.
 * Throws BackupCryptoError: 'weak_passphrase' or 'share_unavailable'.
 */
export async function exportBackupFile(data: unknown, passphrase: string, options: ExportBackupOptions = {}): Promise<void> {
  const json = JSON.stringify(data);
  if (typeof json !== 'string') throw new TypeError('Nothing to back up.');
  const files = io();
  const envelope = await encryptBackup(json, passphrase, options);
  if (!(await files.canShare())) throw new BackupCryptoError('share_unavailable');
  const uri = await files.writeExport(backupFileName(options.now), JSON.stringify(envelope));
  await withAppSuspended(() => files.share(uri, options.dialogTitle));
}

/** Opens the system file picker for a backup; null when the user cancels. */
export async function pickBackupFile(): Promise<PickedBackupFile | null> {
  const files = io();
  return withAppSuspended(() => files.pick());
}

/**
 * Reads, decrypts and parses a backup file. Returns the original data
 * (pass it to the store's importBackup, which validates it).
 * Throws BackupCryptoError with code 'unreadable', 'not_a_backup',
 * 'unsupported_version', 'damaged' or 'wrong_passphrase_or_damaged'.
 */
export async function readBackupFile(
  file: { uri: string },
  passphrase: string,
  options: Pick<EncryptOptions, 'deps' | 'onProgress'> = {},
): Promise<unknown> {
  const files = io();
  const size = files.fileSize(file.uri);
  if (size != null && size > MAX_BACKUP_FILE_BYTES) throw new BackupCryptoError('not_a_backup');
  let text: string;
  try {
    text = await files.readText(file.uri);
  } catch {
    throw new BackupCryptoError('unreadable');
  }
  const envelope = parseEnvelope(text);
  const json = await decryptBackup(envelope, passphrase, options);
  try {
    return JSON.parse(json) as unknown;
  } catch {
    throw new BackupCryptoError('damaged');
  }
}

/** Removes exported backup files from the cache (best effort). */
export async function clearBackupExports(): Promise<void> {
  try {
    await io().clearExports();
  } catch {
    // Nothing to clear, or the cache is already gone.
  }
}
