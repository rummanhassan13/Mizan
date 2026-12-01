import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { initI18n } from '../../../i18n';
import { salahUnitsOn } from '../../../prayer/today';
import { bindMizanStore } from '../../../store/hooks';
import { habitId, makeTestStore, type TestStore } from '../../../store/__tests__/helpers';
import { ThemeProvider } from '../../../theme/ThemeProvider';
// jest.mock calls below are hoisted above these imports by babel-jest.
import PrayerScreen from '../../../app/(tabs)/prayer';

jest.mock('../../../store/runtime', () => ({ initMizanStore: jest.fn(), getMizanStore: jest.fn() }));
jest.mock('../reminders', () => ({ refreshPrayerRemindersSoon: jest.fn() }));

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
  useLocalSearchParams: () => ({}),
}));
const mockRouter = (jest.requireMock('expo-router') as { router: { push: jest.Mock } }).router;

jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: { View },
    useSharedValue: (v: number) => ({ value: v }),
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

// London in winter: local time equals UTC, which Jest uses.
const LONDON = { lat: 51.5074, lng: -0.1278, city: 'London', countryCode: 'GB' };

let t: TestStore;

function setup(presetKeys: string[], withLocation = true) {
  t = makeTestStore('2026-12-01');
  t.store.getState().completeOnboarding({
    presetKeys,
    settings: withLocation ? { name: 'Amina', ...LONDON } : { name: 'Amina', countryCode: 'GB' },
  });
  bindMizanStore(t.store);
}

const units = () => {
  const s = t.store.getState();
  return salahUnitsOn(s.logs, habitId(t, 'salah'), s.today);
};

beforeAll(() => initI18n('en'));

beforeEach(() => {
  jest.clearAllMocks();
  // 2 pm on 1 Dec 2026: Asr has begun in London, Maghrib is next.
  jest.useFakeTimers({ now: new Date(2026, 11, 1, 14, 0, 0) });
});

afterEach(() => {
  jest.useRealTimers();
});

afterAll(() => bindMizanStore(null));

describe('prayer times tab', () => {
  test('without a location it offers to set one', async () => {
    setup(['salah'], false);
    await wrap(<PrayerScreen />);
    expect(screen.getByText('Where are you?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Set location'));
    expect(mockRouter.push).toHaveBeenCalledWith('/settings/location');
    // The method in use is still shown.
    expect(screen.getByTestId('prayer-method')).toBeTruthy();
  });

  test('shows five prayers, sunrise, the next prayer, both dates, the place and the methods', async () => {
    setup(['salah']);
    await wrap(<PrayerScreen />);
    for (const name of ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']) expect(screen.getByText(name)).toBeTruthy();
    expect(screen.getByTestId('prayer-sunrise')).toBeTruthy();
    expect(screen.getByTestId('prayer-next-label').props.children).toMatch(/^Maghrib in /);
    expect(screen.getByText(/1 December 2026/)).toBeTruthy();
    expect(screen.getByText(/Jumada/)).toBeTruthy();
    expect(screen.getByText('Location: London, United Kingdom')).toBeTruthy();
    expect(screen.getByText(/^Method: /)).toBeTruthy();
    expect(screen.getByText(/^Asr: /)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('prayer-settings'));
    expect(mockRouter.push).toHaveBeenCalledWith('/settings/prayer');
  });

  test('tapping the next unlogged prayer logs one salah unit; long-press undoes it', async () => {
    setup(['salah']);
    await wrap(<PrayerScreen />);
    await fireEvent.press(screen.getByTestId('prayer-row-fajr'));
    expect(units()).toBe(1);
    expect(screen.getByText('Prayed')).toBeTruthy();
    await fireEvent(screen.getByTestId('prayer-row-fajr'), 'longPress');
    expect(units()).toBe(0);
  });

  test('a later prayer asks first, then marks the earlier ones in order', async () => {
    setup(['salah']);
    await wrap(<PrayerScreen />);
    await fireEvent.press(screen.getByTestId('prayer-row-asr'));
    expect(units()).toBe(0);
    expect(screen.getByText('Mark Asr?')).toBeTruthy();
    expect(screen.getByText(/also marks Fajr and Dhuhr/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('prayer-confirm-all'));
    expect(units()).toBe(3);
  });

  test('"Mark just one" logs a single prayer', async () => {
    setup(['salah']);
    await wrap(<PrayerScreen />);
    await fireEvent.press(screen.getByTestId('prayer-row-dhuhr'));
    await fireEvent.press(screen.getByTestId('prayer-confirm-one'));
    expect(units()).toBe(1);
  });

  test('upcoming prayers cannot be marked yet', async () => {
    setup(['salah']);
    await wrap(<PrayerScreen />);
    await fireEvent.press(screen.getByTestId('prayer-row-isha'));
    expect(units()).toBe(0);
  });

  test('without a salah habit it offers to add the preset', async () => {
    setup(['water']);
    await wrap(<PrayerScreen />);
    expect(screen.getByTestId('prayer-no-salah')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('prayer-add-salah'));
    expect(t.store.getState().habits.some((h) => h.presetKey === 'salah' && !h.archivedOn)).toBe(true);
    expect(screen.queryByTestId('prayer-no-salah')).toBeNull();
  });

  test('an archived salah habit is brought back rather than duplicated', async () => {
    setup(['salah', 'water']);
    t.store.getState().archiveHabit(habitId(t, 'salah'));
    t.advanceDays(1);
    t.store.getState().refreshToday();
    await wrap(<PrayerScreen />);
    expect(screen.getByText('Bring back five daily salah')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('prayer-add-salah'));
    expect(t.store.getState().habits.filter((h) => h.presetKey === 'salah')).toHaveLength(1);
  });
});
