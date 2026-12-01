import { clearPin, getLockSettings, isLockEnabled, pinRetryInMs, resetPinAttempts, setPin, updateLockSettings, verifyPin } from '../appLock';
import { setDefaultCryptoDeps } from '../crypto/runtime';
import { onLockConfigChange, resetLockControllerForTests } from '../lockController';
import { DEFAULT_LOCK_SETTINGS, FREE_ATTEMPTS } from '../lockPolicy';
import { hashPin, isPinRecord, isValidPin, verifyPinHash } from '../pin';
import { createMemorySecureStorage, SECURE_KEYS, setSecureStorage } from '../storage';
import { FAST_SCRYPT, nodeDeps } from './nodeCrypto';

describe('PIN hashing', () => {
  test('validates 4 to 6 ASCII digits', () => {
    expect(isValidPin('1234')).toBe(true);
    expect(isValidPin('123456')).toBe(true);
    expect(isValidPin('123')).toBe(false);
    expect(isValidPin('1234567')).toBe(false);
    expect(isValidPin('12a4')).toBe(false);
    expect(isValidPin('١٢٣٤')).toBe(false);
  });

  test('stores only a salted hash and verifies it', async () => {
    const record = await hashPin('2580', nodeDeps, FAST_SCRYPT);
    expect(isPinRecord(record)).toBe(true);
    expect(JSON.stringify(record)).not.toContain('2580');
    await expect(verifyPinHash('2580', record, nodeDeps)).resolves.toBe(true);
    await expect(verifyPinHash('2581', record, nodeDeps)).resolves.toBe(false);
    await expect(verifyPinHash('25800', record, nodeDeps)).resolves.toBe(false);
    await expect(verifyPinHash('abc', record, nodeDeps)).resolves.toBe(false);
  });

  test('the same PIN hashes differently each time', async () => {
    const a = await hashPin('2580', nodeDeps, FAST_SCRYPT);
    const b = await hashPin('2580', nodeDeps, FAST_SCRYPT);
    expect(a.salt).not.toBe(b.salt);
    expect(a.hash).not.toBe(b.hash);
  });

  test('refuses to hash an invalid PIN', async () => {
    await expect(hashPin('12', nodeDeps, FAST_SCRYPT)).rejects.toThrow();
  });
});

describe('app lock storage', () => {
  let store: ReturnType<typeof createMemorySecureStorage>;
  beforeEach(() => {
    store = createMemorySecureStorage();
    setSecureStorage(store);
    setDefaultCryptoDeps(nodeDeps);
    resetLockControllerForTests();
  });
  afterAll(() => {
    setSecureStorage(null);
    setDefaultCryptoDeps(null);
  });

  test('set, verify and clear a PIN; changes are announced', async () => {
    const changed = jest.fn();
    onLockConfigChange(changed);
    expect(await isLockEnabled()).toBe(false);
    await setPin('4321');
    expect(await isLockEnabled()).toBe(true);
    expect(store.snapshot()[SECURE_KEYS.pin]).not.toContain('4321');
    await expect(verifyPin('4321')).resolves.toEqual({ ok: true });
    await clearPin();
    expect(await isLockEnabled()).toBe(false);
    expect(changed).toHaveBeenCalledTimes(2);
    await expect(verifyPin('4321')).resolves.toMatchObject({ ok: false, reason: 'not_set' });
  });

  test('wrong PINs count down, then a wait begins; the wait survives a restart', async () => {
    await setPin('4321');
    const t0 = 1_000_000;
    for (let i = 1; i < FREE_ATTEMPTS; i++) {
      const r = await verifyPin('0000', t0);
      expect(r).toMatchObject({ ok: false, reason: 'wrong', attemptsLeft: FREE_ATTEMPTS - i, retryInMs: 0 });
    }
    const fifth = await verifyPin('0000', t0);
    expect(fifth).toMatchObject({ ok: false, reason: 'locked_out', retryInMs: 30_000 });
    // Even the right PIN waits.
    expect(await verifyPin('4321', t0 + 1000)).toMatchObject({ ok: false, reason: 'locked_out' });
    expect(await pinRetryInMs(t0 + 10_000)).toBe(20_000);
    // After the wait, the right PIN works and resets the count.
    expect(await verifyPin('4321', t0 + 31_000)).toEqual({ ok: true });
    expect(await verifyPin('0000', t0 + 32_000)).toMatchObject({ reason: 'wrong', attemptsLeft: FREE_ATTEMPTS - 1 });
    await resetPinAttempts();
    expect(await pinRetryInMs(t0)).toBe(0);
  });

  test('lock settings default and update', async () => {
    expect(await getLockSettings()).toEqual(DEFAULT_LOCK_SETTINGS);
    expect(await updateLockSettings({ biometrics: true })).toEqual({ ...DEFAULT_LOCK_SETTINGS, biometrics: true });
    expect(await updateLockSettings({ timeoutMs: 0 })).toEqual({ timeoutMs: 0, biometrics: true });
    expect(await getLockSettings()).toEqual({ timeoutMs: 0, biometrics: true });
  });
});
