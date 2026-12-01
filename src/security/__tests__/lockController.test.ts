import {
  beginAppSuspension,
  INITIAL_LOCK_STATE,
  isAppSuspended,
  lockReducer,
  notifyLockConfigChanged,
  onLockConfigChange,
  resetLockControllerForTests,
  withAppSuspended,
  type LockEvent,
  type LockState,
} from '../lockController';

const run = (events: LockEvent[], start: LockState = INITIAL_LOCK_STATE) => events.reduce(lockReducer, start);

beforeEach(() => resetLockControllerForTests());

describe('lockReducer', () => {
  test('cold start locks only when a PIN is set', () => {
    expect(run([{ type: 'configured', enabled: true, coldStart: true }]).locked).toBe(true);
    expect(run([{ type: 'configured', enabled: false, coldStart: true }]).locked).toBe(false);
  });

  test('setting a PIN mid-session does not lock immediately; removing one unlocks', () => {
    const s = run([
      { type: 'configured', enabled: false, coldStart: true },
      { type: 'configured', enabled: true, coldStart: false },
    ]);
    expect(s.locked).toBe(false);
    expect(run([{ type: 'configured', enabled: true, coldStart: true }, { type: 'configured', enabled: false, coldStart: false }]).locked).toBe(false);
  });

  test('returning after the timeout locks; a quick return does not', () => {
    const away = (ms: number) =>
      run([
        { type: 'configured', enabled: true, coldStart: false },
        { type: 'background', now: 1000, suspended: false },
        { type: 'foreground', now: 1000 + ms, enabled: true, timeoutMs: 60_000 },
      ]);
    expect(away(30_000).locked).toBe(false);
    expect(away(60_000).locked).toBe(true);
    expect(away(30_000).backgroundedAt).toBeNull();
  });

  test('the clock starts at the first background event', () => {
    const s = run([
      { type: 'background', now: 0, suspended: false },
      { type: 'background', now: 50_000, suspended: false },
      { type: 'foreground', now: 61_000, enabled: true, timeoutMs: 60_000 },
    ]);
    expect(s.locked).toBe(true);
  });

  test('a share sheet opened by the app gets the grace period', () => {
    const s = run([
      { type: 'background', now: 0, suspended: true },
      { type: 'foreground', now: 120_000, enabled: true, timeoutMs: 0 },
    ]);
    expect(s.locked).toBe(false);
  });

  test('stays locked until unlocked; never locks when disabled', () => {
    const locked = run([{ type: 'configured', enabled: true, coldStart: true }, { type: 'foreground', now: 5, enabled: true, timeoutMs: 60_000 }]);
    expect(locked.locked).toBe(true);
    expect(lockReducer(locked, { type: 'unlock' }).locked).toBe(false);
    expect(run([{ type: 'background', now: 0, suspended: false }, { type: 'foreground', now: 1e9, enabled: false, timeoutMs: 0 }]).locked).toBe(false);
    expect(lockReducer(INITIAL_LOCK_STATE, { type: 'lock', enabled: false }).locked).toBe(false);
    expect(lockReducer(INITIAL_LOCK_STATE, { type: 'lock', enabled: true }).locked).toBe(true);
  });
});

describe('suspension and config signals', () => {
  test('withAppSuspended marks the app while the task runs, even if it throws', async () => {
    expect(isAppSuspended()).toBe(false);
    let during = false;
    await withAppSuspended(async () => {
      during = isAppSuspended();
    });
    expect(during).toBe(true);
    expect(isAppSuspended()).toBe(false);
    await expect(
      withAppSuspended(async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(isAppSuspended()).toBe(false);
  });

  test('nested suspensions and double-ending are safe', () => {
    const a = beginAppSuspension();
    const b = beginAppSuspension();
    a();
    a();
    expect(isAppSuspended()).toBe(true);
    b();
    expect(isAppSuspended()).toBe(false);
  });

  test('config listeners can unsubscribe and survive a failing neighbour', () => {
    const good = jest.fn();
    onLockConfigChange(() => {
      throw new Error('bad');
    });
    const off = onLockConfigChange(good);
    notifyLockConfigChanged();
    expect(good).toHaveBeenCalledTimes(1);
    off();
    notifyLockConfigChanged();
    expect(good).toHaveBeenCalledTimes(1);
  });
});
