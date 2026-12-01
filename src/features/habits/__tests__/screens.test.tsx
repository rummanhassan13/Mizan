import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { Alert } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { initI18n } from '../../../i18n';
import { bindMizanStore } from '../../../store/hooks';
import { habitId, onboarded, type TestStore } from '../../../store/__tests__/helpers';
import { ThemeProvider } from '../../../theme/ThemeProvider';
import NewHabitScreen from '../../../app/habit/new';
import EditHabitScreen from '../../../app/habit/[id]';
import HabitsScreen from '../../../app/habits';

jest.mock('../../../store/runtime', () => ({ initMizanStore: jest.fn(), getMizanStore: jest.fn() }));
jest.mock('../sync', () => ({ syncRemindersSoon: jest.fn() }));
jest.mock('expo-router', () => {
  const params: { current: Record<string, string> } = { current: {} };
  return {
    router: { back: jest.fn(), push: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
    useLocalSearchParams: () => params.current,
    __params: params,
  };
});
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

const routerMock = jest.requireMock('expo-router') as {
  router: { back: jest.Mock; push: jest.Mock; replace: jest.Mock };
  __params: { current: Record<string, string> };
};
const setParams = (p: Record<string, string>) => {
  routerMock.__params.current = p;
};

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

let t: TestStore;
beforeAll(() => {
  initI18n('en');
});
beforeEach(() => {
  jest.clearAllMocks();
  t = onboarded(['salah', 'water', 'backbiting']);
  bindMizanStore(t.store);
  setParams({});
});
afterEach(() => bindMizanStore(null));

describe('new habit', () => {
  test('asks for a name, then saves and goes back', async () => {
    await wrap(<NewHabitScreen />);
    await fireEvent.press(screen.getByTestId('habit-save'));
    expect(screen.getByText('Give the habit a name.')).toBeTruthy();
    expect(t.store.getState().habits).toHaveLength(3);

    await fireEvent.changeText(screen.getByTestId('habit-name'), 'Read Surah Al-Mulk');
    await fireEvent.changeText(screen.getByTestId('habit-niyyah'), 'For the night');
    await fireEvent.press(screen.getByTestId('habit-save'));
    const created = t.store.getState().habits.find((h) => h.name === 'Read Surah Al-Mulk');
    expect(created).toMatchObject({ kind: 'good', niyyah: 'For the night', categoryKey: 'huquq_allah' });
    expect(routerMock.router.back).toHaveBeenCalled();
  });

  test('chosen weekdays need a day', async () => {
    await wrap(<NewHabitScreen />);
    await fireEvent.changeText(screen.getByTestId('habit-name'), 'Halaqah');
    await fireEvent.press(screen.getByTestId('habit-schedule-weekdays'));
    await fireEvent.press(screen.getByTestId('habit-save'));
    expect(screen.getByText('Choose at least one day.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('habit-day-5'));
    await fireEvent.press(screen.getByTestId('habit-save'));
    expect(t.store.getState().habits.find((h) => h.name === 'Halaqah')?.schedule).toEqual({ type: 'weekdays', days: [5] });
  });

  test('starts from a preset and adds a prayer reminder', async () => {
    setParams({ presetKey: 'quran' });
    await wrap(<NewHabitScreen />);
    expect(screen.getByDisplayValue('Quran')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('habit-reminders-add'));
    await fireEvent.press(screen.getByText('Around a prayer'));
    expect(screen.getByText('10 min after Fajr')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('habit-save'));
    const quran = t.store.getState().habits.find((h) => h.presetKey === 'quran');
    expect(quran).toMatchObject({ name: 'Quran', targetCount: 2, unit: 'pages', reminders: [{ kind: 'prayer', prayer: 'fajr', offsetMin: 10 }] });
  });

  test('a gentle note past 12 active habits, never a block', async () => {
    const s = t.store.getState();
    for (let i = 0; i < 9; i++) s.addHabit({ name: `Habit ${i}`, categoryKey: 'body', kind: 'good' });
    await wrap(<NewHabitScreen />);
    expect(screen.getByText(/You have 13 active habits/)).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('habit-name'), 'One more');
    await fireEvent.press(screen.getByTestId('habit-save'));
    expect(t.store.getState().habits.some((h) => h.name === 'One more')).toBe(true);
  });
});

describe('edit habit', () => {
  test('a habit with logs keeps its kind and is archived, not deleted', async () => {
    const id = habitId(t, 'water');
    t.store.getState().logDone(id);
    setParams({ id });
    await wrap(<EditHabitScreen />);
    expect(screen.getByText(/already has history/)).toBeTruthy();
    expect(screen.queryByTestId('habit-delete')).toBeNull();
    expect(screen.getByText(/can be archived but not deleted/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('habit-kind-bad'));
    expect(screen.getByTestId('habit-kind-good').props.accessibilityState.checked).toBe(true);
  });

  test('a habit without logs can be deleted after confirming', async () => {
    const id = habitId(t, 'backbiting');
    setParams({ id });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _b, buttons) => {
      buttons?.find((b) => b.style === 'destructive')?.onPress?.();
    });
    await wrap(<EditHabitScreen />);
    await fireEvent.press(screen.getByTestId('habit-delete'));
    expect(alert).toHaveBeenCalled();
    expect(t.store.getState().habits.some((h) => h.id === id)).toBe(false);
    alert.mockRestore();
  });

  test('edits save through the store', async () => {
    const id = habitId(t, 'water');
    setParams({ id });
    await wrap(<EditHabitScreen />);
    await fireEvent.press(screen.getByTestId('habit-target-inc', { includeHiddenElements: true }));
    await fireEvent.press(screen.getByTestId('habit-save'));
    expect(t.store.getState().habits.find((h) => h.id === id)?.targetCount).toBe(9);
    expect(t.store.getState().habits.find((h) => h.id === id)?.name).toBe('Water');
  });

  test('unknown id shows a calm empty state', async () => {
    setParams({ id: 'missing' });
    await wrap(<EditHabitScreen />);
    expect(screen.getByText('This habit isn’t here any more')).toBeTruthy();
  });
});

describe('manage habits', () => {
  test('groups by category, reorders and archives', async () => {
    t.store.getState().addHabit({ name: 'Morning walk', categoryKey: 'body', kind: 'good' });
    await wrap(<HabitsScreen />);
    expect(screen.getByText('Huquq Allah')).toBeTruthy();
    expect(screen.getByText('Body as amanah')).toBeTruthy();
    const water = habitId(t, 'water');
    await fireEvent.press(screen.getByTestId(`habit-row-${water}-down`));
    const body = t.store.getState().habits.filter((h) => h.categoryKey === 'body').sort((a, b) => a.sort - b.sort);
    expect(body.map((h) => h.name)).toEqual(['Morning walk', 'Water']);

    await fireEvent.press(screen.getByTestId(`habit-row-${water}-archive`));
    expect(t.store.getState().habits.find((h) => h.id === water)?.archivedOn).not.toBeNull();
    expect(screen.getByText('Archived')).toBeTruthy();
    await fireEvent.press(screen.getByTestId(`habit-row-${water}-restore`));
    expect(t.store.getState().habits.find((h) => h.id === water)?.archivedOn).toBeNull();
  });

  test('preset picker opens the editor with the preset', async () => {
    await wrap(<HabitsScreen />);
    await fireEvent.press(screen.getByTestId('habits-presets'));
    await fireEvent.press(screen.getByTestId('preset-kindness'));
    expect(routerMock.router.push).toHaveBeenCalledWith({ pathname: '/habit/new', params: { presetKey: 'kindness' } });
  });
});
