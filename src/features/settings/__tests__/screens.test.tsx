import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { Alert, Text as RNText } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { initI18n } from '../../../i18n';
import { bindMizanStore } from '../../../store/hooks';
import { onboarded, type TestStore } from '../../../store/__tests__/helpers';
import { ThemeProvider } from '../../../theme/ThemeProvider';
import { setBackupFileIO, type BackupFileIO } from '../../../security/backupFile';
import { setDefaultCryptoDeps } from '../../../security/crypto/runtime';
import { isLockEnabled, setPin } from '../../../security/appLock';
import { resetLockControllerForTests } from '../../../security/lockController';
import { createMemorySecureStorage, SECURE_KEYS, setSecureStorage } from '../../../security/storage';
import { LockGate } from '../../../security/LockGate';
import { nodeDeps } from '../../../security/__tests__/nodeCrypto';
import SettingsScreen from '../../../app/(tabs)/settings';
import ExcusedSettingsScreen from '../../../app/settings/excused';
import LockSettingsScreen from '../../../app/settings/lock';
import BackupSettingsScreen from '../../../app/settings/backup';
import DeleteEverythingScreen from '../../../app/settings/delete';
import PrayerSettingsScreen from '../../../app/settings/prayer';
import NotificationSettingsScreen from '../../../app/settings/notifications';
import LocationSettingsScreen from '../../../app/settings/location';
import PrivacyPolicyScreen from '../../../app/settings/privacy';

const mockStore: { current: TestStore | null } = { current: null };

jest.mock('../../../store/runtime', () => ({
  initMizanStore: jest.fn(),
  getMizanStore: () => mockStore.current!.store,
}));
jest.mock('../sync', () => ({ refreshRemindersSoon: jest.fn() }));
jest.mock('../../../notifications', () => ({
  refreshNotifications: jest.fn(() => Promise.resolve(null)),
  cancelAllNotifications: jest.fn(() => Promise.resolve([])),
  unregisterNotificationRefreshTask: jest.fn(() => Promise.resolve()),
  getNotificationPermission: jest.fn(() => Promise.resolve('granted')),
  requestNotificationPermission: jest.fn(() => Promise.resolve('granted')),
  canScheduleExactAlarms: jest.fn(() => Promise.resolve(true)),
  openExactAlarmSettings: jest.fn(() => Promise.resolve(true)),
}));
jest.mock('../../../location/device', () => ({
  locateDevice: jest.fn(() =>
    Promise.resolve({
      status: 'ok',
      place: { latitude: 24.86, longitude: 67.01, city: 'Karachi', countryCode: 'PK', timeZone: 'Asia/Karachi', source: 'device' },
    }),
  ),
}));
jest.mock('../../../security/biometrics', () => ({
  getBiometricStatus: jest.fn(() => Promise.resolve({ hasHardware: false, isEnrolled: false, available: false, kinds: [] })),
  authenticateWithBiometrics: jest.fn(() => Promise.resolve({ success: false, error: 'not_available' })),
}));
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
}));
jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: { View },
    useSharedValue: (v: number) => {
      const sv = { value: v, get: () => sv.value, set: (n: number) => void (sv.value = n) };
      return sv;
    },
    useAnimatedStyle: (fn: () => object) => fn(),
    withSpring: (v: number) => v,
    withTiming: (v: number) => v,
    useReducedMotion: () => false,
  };
});
jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  impactAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
}));

const routerMock = (jest.requireMock('expo-router') as { router: { push: jest.Mock; replace: jest.Mock } }).router;
const notificationsMock = jest.requireMock('../../../notifications') as { cancelAllNotifications: jest.Mock };

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
function wrap(ui: ReactElement) {
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ThemeProvider preference="light" language="en" haptics={false}>
        {ui}
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}

/** Answers Alert.alert by pressing the destructive (or last) button. */
function confirmAlerts() {
  return jest.spyOn(Alert, 'alert').mockImplementation((_t, _b, buttons) => {
    const b = buttons?.find((x) => x.style === 'destructive') ?? buttons?.[buttons.length - 1];
    b?.onPress?.();
  });
}

async function typePin(prefix: string, pin: string) {
  for (const d of pin) await fireEvent.press(screen.getByTestId(`${prefix}-key-${d}`));
  await fireEvent.press(screen.getByTestId(`${prefix}-submit`));
}

let t: TestStore;
let secure: ReturnType<typeof createMemorySecureStorage>;

beforeAll(() => {
  initI18n('en');
  setDefaultCryptoDeps(nodeDeps);
});
afterAll(() => {
  setDefaultCryptoDeps(null);
  setSecureStorage(null);
  setBackupFileIO(null);
});
beforeEach(() => {
  jest.clearAllMocks();
  t = onboarded(['salah', 'water', 'backbiting']);
  mockStore.current = t;
  bindMizanStore(t.store);
  secure = createMemorySecureStorage();
  setSecureStorage(secure);
  resetLockControllerForTests();
});
afterEach(() => {
  bindMizanStore(null);
  jest.restoreAllMocks();
});

describe('settings tab', () => {
  test('theme, month mode, feel toggles and links save through the store', async () => {
    await wrap(<SettingsScreen />);
    await fireEvent.press(screen.getByText('Night'));
    expect(t.store.getState().settings.theme).toBe('dark');
    await fireEvent.press(screen.getByText('Hijri'));
    expect(t.store.getState().settings.monthMode).toBe('hijri');
    await fireEvent(screen.getByTestId('settings-reduced-motion'), 'valueChange', true);
    expect(t.store.getState().settings.reducedMotion).toBe(true);
    await fireEvent.press(screen.getByTestId('settings-prayer'));
    expect(routerMock.push).toHaveBeenCalledWith('/settings/prayer');
    await fireEvent.press(screen.getByTestId('settings-habits'));
    expect(routerMock.push).toHaveBeenCalledWith('/habits');
    expect((await screen.findAllByText('Off')).length).toBeGreaterThan(0);
  });

  test('the Hijri date preview follows the offset live', async () => {
    await wrap(<SettingsScreen />);
    const before = screen.getByTestId('settings-hijri-preview').props.children as string;
    await fireEvent.press(screen.getByTestId('settings-hijri-offset-inc', { includeHiddenElements: true }));
    expect(t.store.getState().settings.hijriOffset).toBe(1);
    const after = screen.getByTestId('settings-hijri-preview').props.children as string;
    expect(after).not.toBe(before);
    expect(after).toMatch(/Today shows as/);
  });

  test('name saves on blur', async () => {
    await wrap(<SettingsScreen />);
    await fireEvent.changeText(screen.getByTestId('settings-name'), '  Maryam ');
    await fireEvent(screen.getByTestId('settings-name'), 'blur');
    expect(t.store.getState().settings.name).toBe('Maryam');
  });

  test('the name field follows a name changed elsewhere (backup restore)', async () => {
    await wrap(<SettingsScreen />);
    await act(async () => {
      t.store.getState().setSettings({ name: 'Hafsa' });
    });
    expect(screen.getByTestId('settings-name').props.value).toBe('Hafsa');
  });

  test('excused days read "On now", then "Ends today" once ended', async () => {
    await wrap(<SettingsScreen />);
    let period = t.store.getState().excused[0];
    await act(async () => {
      period = t.store.getState().startExcused({ scope: 'all' });
    });
    expect(screen.getByText('On now')).toBeTruthy();
    await act(async () => {
      t.store.getState().endExcused(period.id);
    });
    expect(screen.queryByText('On now')).toBeNull();
    expect(screen.getByText('Ends today')).toBeTruthy();
  });

  test('the privacy policy is one tap away and reads in plain language', async () => {
    await wrap(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId('settings-privacy-policy'));
    expect(routerMock.push).toHaveBeenCalledWith('/settings/privacy');
  });

  test('the privacy policy page', async () => {
    await wrap(<PrivacyPolicyScreen />);
    expect(screen.getByText('Privacy policy')).toBeTruthy();
    expect(screen.getByText(/There is no account and there are no ads/)).toBeTruthy();
    expect(screen.getByText(/Backups are encrypted with your passphrase/)).toBeTruthy();
  });
});

describe('excused days', () => {
  test('start with a private reason, end it, then delete it', async () => {
    const alert = confirmAlerts();
    await wrap(<ExcusedSettingsScreen />);
    await fireEvent.press(screen.getByText('Salah and fasting only'));
    await fireEvent.changeText(screen.getByTestId('excused-reason'), ' travel ');
    await fireEvent.press(screen.getByTestId('excused-start'));
    const [period] = t.store.getState().excused;
    expect(period).toMatchObject({ scope: 'salah_fasting', reason: 'travel', start: '2026-12-01', end: null });
    expect(screen.getByTestId(`excused-open-${period.id}`)).toBeTruthy();

    // Ending it keeps today excused, but it reads as ended, with no End button,
    // and the start form is back.
    await fireEvent.press(screen.getByTestId('excused-end'));
    expect(t.store.getState().excused[0].end).toBe('2026-12-01');
    expect(screen.queryByTestId(`excused-open-${period.id}`)).toBeNull();
    expect(screen.queryByTestId('excused-end')).toBeNull();
    expect(screen.getByTestId(`excused-ending-${period.id}`)).toBeTruthy();
    expect(screen.getByText('Ends today')).toBeTruthy();
    expect(screen.getByTestId('excused-start')).toBeTruthy();

    // Changed their mind the same day: keep it going.
    await fireEvent.press(screen.getByTestId('excused-resume'));
    expect(t.store.getState().excused).toHaveLength(1);
    expect(t.store.getState().excused[0].end).toBeNull();
    expect(screen.getByTestId(`excused-open-${period.id}`)).toBeTruthy();

    // Ended again, then started again with the same scope: the same period resumes.
    await fireEvent.press(screen.getByTestId('excused-end'));
    await fireEvent.press(screen.getByText('Salah and fasting only'));
    await fireEvent.press(screen.getByTestId('excused-start'));
    expect(t.store.getState().excused).toHaveLength(1);
    expect(t.store.getState().excused[0]).toMatchObject({ id: period.id, end: null, reason: 'travel' });

    // Move a day on after ending it so it becomes history.
    await fireEvent.press(screen.getByTestId('excused-end'));
    await act(async () => {
      t.setNow('2026-12-02');
      t.store.getState().refreshToday();
    });
    expect(await screen.findByTestId(`excused-past-${period.id}`)).toBeTruthy();
    await fireEvent.press(screen.getByTestId(`excused-delete-${period.id}`));
    expect(alert).toHaveBeenCalled();
    expect(t.store.getState().excused).toHaveLength(0);
  });
});

describe('app lock', () => {
  test('set a PIN with confirmation, then turn the lock off with the current PIN', async () => {
    await wrap(<LockSettingsScreen />);
    await fireEvent.press(await screen.findByTestId('lock-set'));
    await typePin('lock-pad', '2580');
    await typePin('lock-pad', '2581');
    expect(screen.getByText('The PINs don’t match. Try again.')).toBeTruthy();
    await typePin('lock-pad', '2580');
    await typePin('lock-pad', '2580');
    await waitFor(() => expect(t.store.getState().settings.appLockEnabled).toBe(true));
    expect(await isLockEnabled()).toBe(true);
    expect(await screen.findByText('App lock is on')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('lock-remove'));
    await typePin('lock-pad', '9999');
    expect(await screen.findByText(/That PIN isn’t right/)).toBeTruthy();
    await typePin('lock-pad', '2580');
    await waitFor(() => expect(t.store.getState().settings.appLockEnabled).toBe(false));
    expect(await isLockEnabled()).toBe(false);
  });

  test('lock timeout choice is saved', async () => {
    await setPin('2580');
    await wrap(<LockSettingsScreen />);
    await fireEvent.press(await screen.findByTestId('lock-timeout-0'));
    await waitFor(() => expect(JSON.parse(secure.snapshot()[SECURE_KEYS.lockSettings]!).timeoutMs).toBe(0));
  });
});

describe('LockGate', () => {
  test('locks on a cold start when a PIN is set and unlocks with it', async () => {
    await setPin('2580');
    await wrap(
      <LockGate>
        <RNText>secret jar</RNText>
      </LockGate>,
    );
    expect(await screen.findByTestId('lock-screen')).toBeTruthy();
    await typePin('lock-screen-pad', '1111');
    expect(await screen.findByText(/That PIN isn’t right/)).toBeTruthy();
    await typePin('lock-screen-pad', '2580');
    await waitFor(() => expect(screen.queryByTestId('lock-screen')).toBeNull());
    expect(screen.getByText('secret jar')).toBeTruthy();
  });

  test('shows the app straight away when no PIN is set', async () => {
    await wrap(
      <LockGate>
        <RNText>open jar</RNText>
      </LockGate>,
    );
    await waitFor(() => expect(screen.queryByTestId('lock-cover')).toBeNull());
    expect(screen.queryByTestId('lock-screen')).toBeNull();
  });
});

function fakeIO(): BackupFileIO & { files: Map<string, string>; shared: string[] } {
  const files = new Map<string, string>();
  const shared: string[] = [];
  return {
    files,
    shared,
    async writeExport(name, text) {
      const uri = `file:///cache/${name}`;
      files.set(uri, text);
      return uri;
    },
    fileSize: () => null,
    readText: async (uri) => files.get(uri) ?? Promise.reject(new Error('missing')),
    canShare: async () => true,
    async share(uri) {
      shared.push(uri);
    },
    pick: async () => (shared[0] ? { uri: shared[0], name: 'mizan-backup.mizan' } : null),
    clearExports: async () => files.clear(),
  };
}

describe('backup', () => {
  test('export with a confirmed passphrase, then restore it over changed data', async () => {
    const io = fakeIO();
    setBackupFileIO(io);
    const alert = confirmAlerts();
    await wrap(<BackupSettingsScreen />);

    await fireEvent.changeText(screen.getByTestId('backup-passphrase'), 'green lamp river stone');
    expect(screen.getByText('Strength: strong')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('backup-passphrase-confirm'), 'green lamp river stonE');
    await fireEvent.press(screen.getByTestId('backup-export'));
    expect(screen.getByText('The passphrases don’t match.')).toBeTruthy();
    expect(io.shared).toHaveLength(0);

    await fireEvent.changeText(screen.getByTestId('backup-passphrase-confirm'), 'green lamp river stone');
    await fireEvent.press(screen.getByTestId('backup-export'));
    await waitFor(() => expect(io.shared).toHaveLength(1));
    expect(await screen.findByTestId('backup-export-message')).toBeTruthy();
    expect(io.files.get(io.shared[0])).not.toContain('Water');

    // Change data after the backup.
    await act(async () => {
      t.store.getState().setSettings({ name: 'Changed' });
    });

    await fireEvent.press(screen.getByTestId('backup-pick'));
    expect(await screen.findByTestId('backup-file-name')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('backup-import-passphrase'), 'wrong passphrase');
    await fireEvent.press(screen.getByTestId('backup-restore'));
    expect(await screen.findByText('That passphrase doesn’t open this backup.')).toBeTruthy();
    expect(t.store.getState().settings.name).toBe('Changed');

    await fireEvent.changeText(screen.getByTestId('backup-import-passphrase'), 'green lamp river stone');
    await fireEvent.press(screen.getByTestId('backup-restore'));
    await waitFor(() => expect(t.store.getState().settings.name).toBe('Amina'));
    expect(alert).toHaveBeenCalledWith('Replace everything on this phone?', expect.any(String), expect.any(Array));
  });
});

describe('delete everything', () => {
  test('needs the alert and the typed word, then wipes and starts onboarding', async () => {
    await setPin('2580');
    const alert = confirmAlerts();
    await wrap(<DeleteEverythingScreen />);
    await fireEvent.press(screen.getByTestId('delete-start'));
    expect(alert).toHaveBeenCalled();
    expect(screen.getByTestId('delete-final').props.accessibilityState?.disabled).toBe(true);
    await fireEvent.changeText(screen.getByTestId('delete-type'), 'delete');
    await fireEvent.press(screen.getByTestId('delete-final'));
    await waitFor(() => expect(routerMock.replace).toHaveBeenCalledWith('/onboarding'));
    expect(t.store.getState().settings.onboarded).toBe(false);
    expect(t.store.getState().habits).toHaveLength(0);
    expect(notificationsMock.cancelAllNotifications).toHaveBeenCalled();
    expect(secure.snapshot()).toEqual({});
  });
});

describe('prayer, reminders and location', () => {
  test('method, Asr and adjustments save, and the preview shows today’s times', async () => {
    t.store.getState().setSettings({ lat: 24.86, lng: 67.01, city: 'Karachi', countryCode: 'PK' });
    await wrap(<PrayerSettingsScreen />);
    expect(screen.getByTestId('prayer-preview')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('prayer-method-UmmAlQura'));
    expect(t.store.getState().settings.calcMethod).toBe('UmmAlQura');
    await fireEvent.press(screen.getByTestId('prayer-asr-standard'));
    expect(t.store.getState().settings.asrMethod).toBe('standard');
    await fireEvent.press(screen.getByTestId('prayer-adjust-maghrib-inc', { includeHiddenElements: true }));
    expect(t.store.getState().settings.prayerAdjustments.maghrib).toBe(1);
    await fireEvent.press(screen.getByTestId('prayer-reset-adjustments'));
    expect(t.store.getState().settings.prayerAdjustments.maghrib).toBe(0);
  });

  test('Sunnah nudges and quiet hours save', async () => {
    await wrap(<NotificationSettingsScreen />);
    await fireEvent(screen.getByTestId('notif-sunnah-friday'), 'valueChange', true);
    expect(t.store.getState().settings.notifications.sunnah.friday).toBe(true);
    await fireEvent.press(screen.getByTestId('notif-headsup-inc', { includeHiddenElements: true }));
    expect(t.store.getState().settings.notifications.prayerHeadsUpMin).toBeGreaterThan(0);
  });

  test('city search sets the location', async () => {
    await wrap(<LocationSettingsScreen />);
    await fireEvent.changeText(screen.getByTestId('location-search'), 'Lahore');
    await fireEvent.press(screen.getByTestId('location-city-lahore-pk'));
    expect(t.store.getState().settings.city).toBe('Lahore');
    expect(screen.getByTestId('location-saved')).toBeTruthy();
  });
});
