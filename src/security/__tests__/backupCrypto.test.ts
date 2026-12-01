import {
  BackupCryptoError,
  decryptBackup,
  encryptBackup,
  ENVELOPE_FORMAT,
  parseEnvelope,
  passphraseIssue,
  type BackupEnvelope,
} from '../backupCrypto';
import { base64Decode, base64Encode } from '../crypto/encoding';
import { FAST_SCRYPT, nodeDeps } from './nodeCrypto';

const opts = { deps: nodeDeps, scrypt: FAST_SCRYPT };
const json = JSON.stringify({ format: 'mizan-backup', habits: [{ name: 'Quran — 2 pages', note: 'اردو ✓ 🌙' }] });

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return 'resolved';
  } catch (e) {
    return e instanceof BackupCryptoError ? e.code : `other: ${String(e)}`;
  }
}

describe('backup encryption', () => {
  test('round trip returns the exact JSON, including Urdu and emoji', async () => {
    const env = await encryptBackup(json, 'correct horse battery', opts);
    expect(env.format).toBe(ENVELOPE_FORMAT);
    expect(env.cipher).toBe('aes-256-gcm');
    expect(env.N).toBe(FAST_SCRYPT.N);
    expect(JSON.stringify(env)).not.toContain('Quran');
    await expect(decryptBackup(env, 'correct horse battery', { deps: nodeDeps })).resolves.toBe(json);
    // The envelope also decrypts from its serialised text form.
    await expect(decryptBackup(JSON.stringify(env), 'correct horse battery', { deps: nodeDeps })).resolves.toBe(json);
  });

  test('fresh salt and IV each time', async () => {
    const a = await encryptBackup(json, 'passphrase-1', opts);
    const b = await encryptBackup(json, 'passphrase-1', opts);
    expect(a.salt).not.toBe(b.salt);
    expect(a.iv).not.toBe(b.iv);
    expect(a.ciphertext).not.toBe(b.ciphertext);
  });

  test('normalises the passphrase (NFKC) so keyboards agree', async () => {
    const env = await encryptBackup(json, 'ﬁsh and chips', opts); // "ﬁ" ligature
    await expect(decryptBackup(env, 'fish and chips', { deps: nodeDeps })).resolves.toBe(json);
  });

  test('a wrong passphrase is reported as such', async () => {
    const env = await encryptBackup(json, 'the right one', opts);
    expect(await codeOf(decryptBackup(env, 'the wrong one', { deps: nodeDeps }))).toBe('wrong_passphrase_or_damaged');
  });

  test('tampering with the ciphertext or header is detected', async () => {
    const env = await encryptBackup(json, 'the right one', opts);
    const bytes = base64Decode(env.ciphertext);
    bytes[3] ^= 1;
    const flipped: BackupEnvelope = { ...env, ciphertext: base64Encode(bytes) };
    expect(await codeOf(decryptBackup(flipped, 'the right one', { deps: nodeDeps }))).toBe('wrong_passphrase_or_damaged');

    const iv = base64Decode(env.iv);
    iv[0] ^= 1;
    expect(await codeOf(decryptBackup({ ...env, iv: base64Encode(iv) }, 'the right one', { deps: nodeDeps }))).toBe(
      'wrong_passphrase_or_damaged',
    );
  });

  test('refuses weak passphrases', async () => {
    expect(passphraseIssue('short')).toBe('too_short');
    expect(passphraseIssue('long enough')).toBeNull();
    expect(await codeOf(encryptBackup(json, 'short', opts))).toBe('weak_passphrase');
  });
});

describe('parseEnvelope', () => {
  let env: BackupEnvelope;
  beforeAll(async () => {
    env = await encryptBackup(json, 'the right one', opts);
  });

  const code = (input: unknown) => {
    try {
      parseEnvelope(input);
      return 'ok';
    } catch (e) {
      return e instanceof BackupCryptoError ? e.code : 'other';
    }
  };

  test('accepts a real envelope as object or text', () => {
    expect(code(env)).toBe('ok');
    expect(code(JSON.stringify(env))).toBe('ok');
  });

  test('rejects things that are not backups', () => {
    expect(code('not json')).toBe('not_a_backup');
    expect(code(null)).toBe('not_a_backup');
    expect(code([])).toBe('not_a_backup');
    expect(code({ format: 'mizan-backup' })).toBe('not_a_backup');
  });

  test('rejects newer versions and unknown algorithms', () => {
    expect(code({ ...env, v: 2 })).toBe('unsupported_version');
    expect(code({ ...env, kdf: 'pbkdf2' })).toBe('unsupported_version');
    expect(code({ ...env, cipher: 'aes-128-cbc' })).toBe('unsupported_version');
  });

  test('bounds the scrypt cost so a hostile file cannot exhaust memory', () => {
    expect(code({ ...env, N: 2 ** 24 })).toBe('damaged');
    expect(code({ ...env, N: 1000 })).toBe('damaged');
    expect(code({ ...env, r: 64 })).toBe('damaged');
    expect(code({ ...env, p: 9 })).toBe('damaged');
  });

  test('bounds the combined scrypt memory and work, not just each parameter', () => {
    // Each in range on its own, but 128 * r * N would be 2 GiB.
    expect(code({ ...env, N: 2 ** 20, r: 16, p: 1 })).toBe('damaged');
    // 128 MiB: still over the 64 MiB memory cap.
    expect(code({ ...env, N: 2 ** 17, r: 8, p: 1 })).toBe('damaged');
    // 64 MiB of memory, but p = 4 makes 2^21 work.
    expect(code({ ...env, N: 2 ** 16, r: 8, p: 4 })).toBe('damaged');
    // The app's own setting and double it are accepted.
    expect(code({ ...env, N: 2 ** 15, r: 8, p: 1 })).toBe('ok');
    expect(code({ ...env, N: 2 ** 16, r: 8, p: 1 })).toBe('ok');
  });

  test('rejects malformed fields', () => {
    expect(code({ ...env, iv: 'AAAA' })).toBe('damaged');
    expect(code({ ...env, salt: '***' })).toBe('damaged');
    expect(code({ ...env, ciphertext: 42 })).toBe('damaged');
  });

  test('error messages are calm and readable', () => {
    expect(new BackupCryptoError('wrong_passphrase_or_damaged').message).toMatch(/passphrase/);
    expect(new BackupCryptoError('unreadable').message.length).toBeGreaterThan(10);
  });
});
