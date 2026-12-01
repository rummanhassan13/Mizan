import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { I18nManager } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { initI18n } from '../../../i18n';
import { bindMizanStore } from '../../../store/hooks';
import { makeTestStore, onboarded, type TestStore } from '../../../store/__tests__/helpers';
import { ThemeProvider } from '../../../theme/ThemeProvider';
import { JarFinale } from '../components/JarFinale';
import { OnboardingDraftProvider } from '../DraftContext';
import WelcomeStep from '../../../app/onboarding/index';
import LocationStep from '../../../app/onboarding/location';
import HabitsStep from '../../../app/onboarding/habits';
import RemindersStep from '../../../app/onboarding/reminders';

jest.mock('../../../store/runtime', () => ({ initMizanStore: jest.fn(), getMizanStore: jest.fn() }));
jest.mock('../../habits/sync', () => ({ syncRemindersSoon: jest.fn() }));
jest.mock('../../../jar', () => ({ JarView: () => null, MiniJar: () => null }));
jest.mock('../../../location/device', () => ({
  locateDevice: jest.fn(() => Promise.resolve({ status: 'denied' })),
}));
jest.mock('../../../notifications', () => ({
  canScheduleExactAlarms: jest.fn(() => Promise.resolve(true)),
  openExactAlarmSettings: jest.fn(() => Promise.resolve(true)),
  refreshNotifications: jest.fn(() => Promise.resolve(null)),
  registerNotificationRefreshTask: jest.fn(() => Promise.resolve(true)),
  requestNotificationPermission: jest.fn(() => Promise.resolve('granted')),
}));
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
  useLocalSearchParams: () => ({}),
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

const router = (jest.requireMock('expo-router') as { router: { push: jest.Mock; replace: jest.Mock } }).router;
const notifications = jest.requireMock('../../../notifications') as { requestNotificationPermission: jest.Mock; registerNotificationRefreshTask: jest.Mock };

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
function wrap(ui: ReactElement) {
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ThemeProvider preference="light" language="en" haptics={false}>
        <OnboardingDraftProvider>{ui}</OnboardingDraftProvider>
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}

let t: TestStore;
beforeAll(() => {
  initI18n('en');
});
beforeEach(() => {
  jest.clearAllMocks();
  t = makeTestStore('2026-12-01');
  bindMizanStore(t.store);
});
afterEach(() => bindMizanStore(null));

test('welcome keeps the name and shows the mirror note', async () => {
  await wrap(<WelcomeStep />);
  expect(screen.getByText(/a mirror for muhasabah/)).toBeTruthy();
  await fireEvent.changeText(screen.getByTestId('onboarding-name'), 'Amina');
  await fireEvent.press(screen.getByTestId('onboarding-continue'));
  expect(t.store.getState().settings.name).toBe('Amina');
  expect(t.store.getState().settings.onboarded).toBe(false);
  expect(router.push).toHaveBeenCalledWith('/onboarding/location');
});

test('choosing Urdu saves the language and explains the layout restart', async () => {
  await wrap(<WelcomeStep />);
  await fireEvent.press(screen.getByTestId('onboarding-language-ur'));
  expect(t.store.getState().settings.language).toBe('ur');
  expect(await screen.findByTestId('onboarding-restart')).toBeTruthy();
  initI18n('en');
});

test('still laid out right to left after a wipe from Urdu: the restart is offered straight away', async () => {
  // "Delete everything" / "Forgot PIN" reset settings to English, but the
  // running app keeps its right-to-left layout until it restarts.
  const rtl = jest.replaceProperty(I18nManager, 'isRTL', true);
  try {
    await wrap(<WelcomeStep />);
    expect(t.store.getState().settings.language).toBe('en');
    expect(screen.getByTestId('onboarding-restart')).toBeTruthy();
  } finally {
    rtl.restore();
  }
});

test('in a matching layout no restart is offered', async () => {
  await wrap(<WelcomeStep />);
  expect(screen.queryByTestId('onboarding-restart')).toBeNull();
});

test('a city sets the country method and shows its full name', async () => {
  await wrap(<LocationStep />);
  expect(screen.getByText('Muslim World League')).toBeTruthy();
  await fireEvent.changeText(screen.getByTestId('location-search'), 'karachi');
  await fireEvent.press(screen.getByTestId('city-karachi-pk'));
  expect(screen.getByText(/Using Karachi/)).toBeTruthy();
  expect(screen.getByText('University of Islamic Sciences, Karachi')).toBeTruthy();
  expect(screen.getByTestId('asr-hanafi').props.accessibilityState.checked).toBe(true);
});

test('denied location falls back to city search', async () => {
  await wrap(<LocationStep />);
  await fireEvent.press(screen.getByTestId('location-device'));
  expect(await screen.findByText(/Location permission is off/)).toBeTruthy();
  expect(screen.getByTestId('location-skip')).toBeTruthy();
});

test('habit step preselects gentle defaults and needs at least one', async () => {
  await wrap(<HabitsStep />);
  expect(screen.getByText('5 habits chosen')).toBeTruthy();
  for (const key of ['salah', 'quran', 'adhkar_morning', 'water', 'kindness']) {
    await fireEvent.press(screen.getByTestId(`onboarding-preset-${key}`));
  }
  expect(screen.getByText('Choose at least one habit to start your jar.')).toBeTruthy();
  expect(screen.getByTestId('onboarding-continue').props.accessibilityState.disabled).toBe(true);
  await fireEvent.press(screen.getByTestId('onboarding-preset-taraweeh'));
  expect(screen.getByText('1 habit chosen')).toBeTruthy();
});

test('last step asks for notifications, completes onboarding, and the user drops the first marble', async () => {
  await wrap(<RemindersStep />);
  await fireEvent.press(screen.getByTestId('onboarding-allow-notifications'));
  expect(notifications.requestNotificationPermission).toHaveBeenCalledWith('en');
  expect(await screen.findByText('Reminders are on.')).toBeTruthy();
  expect(notifications.registerNotificationRefreshTask).toHaveBeenCalled();

  await fireEvent.press(screen.getByTestId('onboarding-finish'));
  const state = t.store.getState();
  expect(state.settings.onboarded).toBe(true);
  expect(state.habits.map((h) => h.presetKey)).toEqual(['salah', 'quran', 'adhkar_morning', 'kindness', 'water']);
  // No log is faked: the jar starts empty until the user taps.
  expect(state.logs).toHaveLength(0);
  expect(screen.getByText('Tap a habit to drop your first marble.')).toBeTruthy();

  await fireEvent.press(screen.getByLabelText(/Morning adhkar\. Not done yet/));
  expect(t.store.getState().logs).toHaveLength(1);
  expect(screen.getByText('Your first marble is in the jar.')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('onboarding-go-to-jar'));
  expect(router.replace).toHaveBeenCalledWith('/(tabs)');
});

describe('jar finale', () => {
  test('with only bad habits, "Resisted" drops the first marble', async () => {
    t = onboarded(['backbiting']);
    bindMizanStore(t.store);
    const done = jest.fn();
    await wrap(<JarFinale onDone={done} />);
    expect(screen.getByText('Tap a habit to drop your first marble.')).toBeTruthy();
    const [chip] = screen.getAllByTestId(/^finale-chip-.*-resisted$/);
    await fireEvent.press(chip);
    const logs = t.store.getState().logs;
    expect(logs).toHaveLength(1);
    expect(logs[0].type).toBe('resisted');
    expect(screen.getByText('Your first marble is in the jar.')).toBeTruthy();
  });

  test('a good habit not scheduled today can still drop the first marble', async () => {
    t = onboarded(['water']);
    bindMizanStore(t.store);
    const id = t.store.getState().habits[0].id;
    // Only on a weekday that isn't today (2026-12-01 is a Tuesday).
    t.store.getState().updateHabit(id, { schedule: { type: 'weekdays', days: [5] } });
    await wrap(<JarFinale onDone={jest.fn()} />);
    expect(screen.getByText('Tap a habit to drop your first marble.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('finale-chip-water'));
    expect(t.store.getState().logs).toHaveLength(1);
  });

  test('with nothing to tap, it says so and "Go to my jar" leads', async () => {
    t = onboarded(['water']);
    bindMizanStore(t.store);
    t.store.getState().startExcused({ scope: 'all' });
    await wrap(<JarFinale onDone={jest.fn()} />);
    expect(screen.queryByText('Tap a habit to drop your first marble.')).toBeNull();
    expect(screen.getByText('Your jar is waiting for its first marble.')).toBeTruthy();
    expect(screen.queryByTestId('finale-chip-water')).toBeNull();
  });
});
