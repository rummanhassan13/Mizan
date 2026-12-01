/**
 * App lock (PIN + biometrics), encrypted backups and the security wipe.
 * Screens import from here.
 */
export { LockGate, type LockGateProps } from './LockGate';
export { useAppUncovered, AppUncoveredContext } from './uncovered';
export { LockScreen, type LockScreenProps } from './components/LockScreen';
export { PinPad, type PinPadProps } from './components/PinPad';

export {
  isLockEnabled,
  setPin,
  clearPin,
  verifyPin,
  pinRetryInMs,
  resetPinAttempts,
  getLockSettings,
  updateLockSettings,
  type VerifyPinResult,
} from './appLock';
export {
  LOCK_TIMEOUT_OPTIONS_MS,
  DEFAULT_LOCK_TIMEOUT_MS,
  DEFAULT_LOCK_SETTINGS,
  SUSPENDED_GRACE_MS,
  FREE_ATTEMPTS,
  shouldLockOnReturn,
  lockoutMsAfter,
  type LockSettings,
} from './lockPolicy';
export {
  lockReducer,
  INITIAL_LOCK_STATE,
  isAppSuspended,
  beginAppSuspension,
  withAppSuspended,
  onLockConfigChange,
  notifyLockConfigChanged,
  type LockState,
  type LockEvent,
} from './lockController';
export { PIN_MIN_LENGTH, PIN_MAX_LENGTH, isValidPin } from './pin';
export { getBiometricStatus, authenticateWithBiometrics, type BiometricStatus, type BiometricKind, type BiometricResult } from './biometrics';

export {
  encryptBackup,
  decryptBackup,
  parseEnvelope,
  passphraseIssue,
  BackupCryptoError,
  MIN_PASSPHRASE_LENGTH,
  BACKUP_SCRYPT,
  type BackupEnvelope,
  type BackupCryptoErrorCode,
} from './backupCrypto';
export {
  exportBackupFile,
  pickBackupFile,
  readBackupFile,
  clearBackupExports,
  backupFileName,
  setBackupFileIO,
  BACKUP_FILE_EXTENSION,
  MAX_BACKUP_FILE_BYTES,
  type BackupFileIO,
  type PickedBackupFile,
  type ExportBackupOptions,
} from './backupFile';
export { deleteEverything } from './wipe';
export { SECURE_KEYS, setSecureStorage, createMemorySecureStorage, type SecureStorage } from './storage';
export { setDefaultCryptoDeps } from './crypto/runtime';
export type { CryptoDeps } from './crypto/types';
export { lockString, formatWait, pinFailureMessage } from './strings';
export { leavingForExternalScreen, openExternal } from './externalScreen';
