import { BackupCryptoError, encryptBackup } from '../backupCrypto';
import {
  backupFileName,
  clearBackupExports,
  exportBackupFile,
  MAX_BACKUP_FILE_BYTES,
  pickBackupFile,
  readBackupFile,
  setBackupFileIO,
  type BackupFileIO,
} from '../backupFile';
import { isAppSuspended, resetLockControllerForTests } from '../lockController';
import { createMemorySecureStorage, SECURE_KEYS, setSecureStorage } from '../storage';
import { deleteEverything } from '../wipe';
import { FAST_SCRYPT, nodeDeps } from './nodeCrypto';

function fakeIO(overrides: Partial<BackupFileIO> = {}) {
  const files = new Map<string, string>();
  const shared: string[] = [];
  const suspendedDuringShare: boolean[] = [];
  let cleared = 0;
  const io: BackupFileIO = {
    async writeExport(name, text) {
      const uri = `file:///cache/mizan-backups/${name}`;
      files.set(uri, text);
      return uri;
    },
    fileSize: (uri) => (files.has(uri) ? files.get(uri)!.length : null),
    async readText(uri) {
      const text = files.get(uri);
      if (text == null) throw new Error('ENOENT');
      return text;
    },
    canShare: async () => true,
    async share(uri) {
      suspendedDuringShare.push(isAppSuspended());
      shared.push(uri);
    },
    pick: async () => null,
    async clearExports() {
      cleared++;
      files.clear();
    },
    ...overrides,
  };
  return { io, files, shared, suspendedDuringShare, cleared: () => cleared };
}

const data = { format: 'mizan-backup', version: 1, habits: [{ name: 'Water', niyyah: 'شکر' }] };
const opts = { deps: nodeDeps, scrypt: FAST_SCRYPT, now: new Date(2026, 11, 1, 9, 30) };

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return 'resolved';
  } catch (e) {
    return e instanceof BackupCryptoError ? e.code : `other: ${String(e)}`;
  }
}

beforeEach(() => resetLockControllerForTests());
afterEach(() => setBackupFileIO(null));

describe('backup files', () => {
  test('file name uses the local date and the .mizan extension', () => {
    expect(backupFileName(new Date(2027, 1, 8, 23, 59))).toBe('mizan-backup-2027-02-08.mizan');
  });

  test('export writes an encrypted file and shares it while the app is marked suspended', async () => {
    const f = fakeIO();
    setBackupFileIO(f.io);
    await exportBackupFile(data, 'a long passphrase', opts);
    expect(f.shared).toEqual(['file:///cache/mizan-backups/mizan-backup-2026-12-01.mizan']);
    expect(f.suspendedDuringShare).toEqual([true]);
    expect(isAppSuspended()).toBe(false);
    const written = f.files.get(f.shared[0])!;
    expect(written).not.toContain('Water');
    expect(JSON.parse(written).format).toBe('mizan-encrypted-backup');

    await expect(readBackupFile({ uri: f.shared[0] }, 'a long passphrase', { deps: nodeDeps })).resolves.toEqual(data);
  });

  test('wrong passphrase, foreign file, unreadable file and huge file give clear codes', async () => {
    const f = fakeIO();
    setBackupFileIO(f.io);
    await exportBackupFile(data, 'a long passphrase', opts);
    const uri = f.shared[0];
    expect(await codeOf(readBackupFile({ uri }, 'not the passphrase', { deps: nodeDeps }))).toBe('wrong_passphrase_or_damaged');

    f.files.set('file:///photo.jpg', 'ÿØgarbage');
    expect(await codeOf(readBackupFile({ uri: 'file:///photo.jpg' }, 'x', { deps: nodeDeps }))).toBe('not_a_backup');
    expect(await codeOf(readBackupFile({ uri: 'file:///missing' }, 'x', { deps: nodeDeps }))).toBe('unreadable');

    setBackupFileIO({ ...f.io, fileSize: () => MAX_BACKUP_FILE_BYTES + 1 });
    expect(await codeOf(readBackupFile({ uri }, 'a long passphrase', { deps: nodeDeps }))).toBe('not_a_backup');
  });

  test('decrypted text that is not JSON counts as damaged', async () => {
    const f = fakeIO();
    setBackupFileIO(f.io);
    const env = await encryptBackup('{not json', 'a long passphrase', { deps: nodeDeps, scrypt: FAST_SCRYPT });
    f.files.set('file:///x.mizan', JSON.stringify(env));
    expect(await codeOf(readBackupFile({ uri: 'file:///x.mizan' }, 'a long passphrase', { deps: nodeDeps }))).toBe('damaged');
  });

  test('weak passphrase and missing share sheet stop the export before anything is written', async () => {
    const f = fakeIO({ canShare: async () => false });
    setBackupFileIO(f.io);
    expect(await codeOf(exportBackupFile(data, 'short', opts))).toBe('weak_passphrase');
    expect(await codeOf(exportBackupFile(data, 'a long passphrase', opts))).toBe('share_unavailable');
    expect(f.files.size).toBe(0);
  });

  test('pick returns null on cancel and the file otherwise, marked suspended', async () => {
    let suspended = false;
    setBackupFileIO(
      fakeIO({
        pick: async () => {
          suspended = isAppSuspended();
          return { uri: 'file:///b.mizan', name: 'b.mizan' };
        },
      }).io,
    );
    await expect(pickBackupFile()).resolves.toEqual({ uri: 'file:///b.mizan', name: 'b.mizan' });
    expect(suspended).toBe(true);
    setBackupFileIO(fakeIO().io);
    await expect(pickBackupFile()).resolves.toBeNull();
  });

  test('clearing exports never throws', async () => {
    setBackupFileIO(fakeIO({ clearExports: async () => Promise.reject(new Error('gone')) }).io);
    await expect(clearBackupExports()).resolves.toBeUndefined();
  });
});

describe('deleteEverything (security)', () => {
  afterAll(() => setSecureStorage(null));

  test('removes every key the module owns and the exported files', async () => {
    const initial = Object.fromEntries(Object.values(SECURE_KEYS).map((k) => [k, 'x']));
    const store = createMemorySecureStorage(initial);
    setSecureStorage(store);
    const f = fakeIO();
    setBackupFileIO(f.io);
    await deleteEverything();
    expect(store.snapshot()).toEqual({});
    expect(f.cleared()).toBe(1);
  });

  test('keeps going when one key fails, then reports it', async () => {
    const store = createMemorySecureStorage({ [SECURE_KEYS.lockSettings]: 'x' });
    setSecureStorage({
      ...store,
      deleteItem: async (key) => {
        if (key === SECURE_KEYS.pin) throw new Error('keystore busy');
        await store.deleteItem(key);
      },
    });
    setBackupFileIO(fakeIO().io);
    await expect(deleteEverything()).rejects.toThrow('keystore busy');
    expect(store.snapshot()).toEqual({});
  });
});
