import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { configureContent } from '../../../content';
import { initI18n } from '../../../i18n';
import { bindMizanStore } from '../../../store/hooks';
import { habitId, makeTestStore, onboarded, type TestStore } from '../../../store/__tests__/helpers';
import { ThemeProvider } from '../../../theme/ThemeProvider';
// jest.mock calls below are hoisted above these imports by babel-jest.
import ShelfScreen from '../../../app/(tabs)/shelf';
import MonthReviewScreen from '../../../app/review/[periodKey]';

jest.mock('../../../store/runtime', () => ({ initMizanStore: jest.fn(), getMizanStore: jest.fn() }));

jest.mock('expo-router', () => {
  const params: { current: Record<string, string> } = { current: {} };
  return {
    router: { back: jest.fn(), push: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
    useLocalSearchParams: () => params.current,
    __params: params,
  };
});
const routerMock = jest.requireMock('expo-router') as {
  router: { back: jest.Mock; push: jest.Mock; replace: jest.Mock; canGoBack: jest.Mock };
  __params: { current: Record<string, string> };
};
const setParams = (p: Record<string, string>) => {
  routerMock.__params.current = p;
};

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
jest.mock('../../../jar', () => ({ JarView: () => null, MiniJar: () => null }));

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
  configureContent({ allowUnreviewed: true });
});

beforeEach(() => {
  t = onboarded(['salah', 'water', 'backbiting']);
  bindMizanStore(t.store);
  jest.clearAllMocks();
  setParams({});
});

afterAll(() => bindMizanStore(null));

describe('shelf', () => {
  test('a new user sees the empty state, 59:18 from the pack and this month waiting in its niche', async () => {
    await wrap(<ShelfScreen />);
    expect(screen.getByText('Sent ahead')).toBeTruthy();
    expect(screen.getByText('The shelf is waiting')).toBeTruthy();
    expect(screen.getByTestId('shelf-ayah')).toBeTruthy();
    expect(screen.getByText('Quran 59:18 (Al-Hashr)')).toBeTruthy();
    expect(screen.getByText('2026')).toBeTruthy();
    expect(screen.getByLabelText('March, empty niche')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('niche-2026-12'));
    expect(routerMock.router.push).toHaveBeenCalledWith('/review/2026-12');
  });

  test('a sealed month sits on last year’s board and opens its review', async () => {
    t.store.getState().logDone(habitId(t, 'water'), 8);
    t.setNow('2027-01-02');
    t.store.getState().refreshToday();
    expect(t.store.getState().jars.find((j) => j.periodKey === '2026-12')?.sealedAt).toBeTruthy();

    await wrap(<ShelfScreen />);
    expect(screen.queryByText('The shelf is waiting')).toBeNull();
    expect(screen.getByText('2027')).toBeTruthy();
    expect(screen.getByText('2026')).toBeTruthy();
    expect(screen.getByLabelText('December 2026, sealed jar. Opens the month review.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('niche-2026-12'));
    expect(routerMock.router.push).toHaveBeenCalledWith('/review/2026-12');
  });

  test('before onboarding there is no jar and no board, only the empty state', async () => {
    const fresh = makeTestStore();
    bindMizanStore(fresh.store);
    await wrap(<ShelfScreen />);
    expect(screen.getByText('The shelf is waiting')).toBeTruthy();
    expect(screen.queryByTestId('niche-2026-12')).toBeNull();
  });
});

describe('month review', () => {
  test('shows categories, best habit, gentle counts, a private slip line, muhasabah and the mirror note', async () => {
    const s = t.store.getState();
    const salah = habitId(t, 'salah');
    const bad = habitId(t, 'backbiting');
    s.logDone(salah, 1);
    s.logDone(salah, 1);
    s.logResisted(bad);
    const slip1 = s.logSlipped(bad);
    s.logSlipped(bad);
    s.makeTawbah(slip1.log.id);
    setParams({ periodKey: '2026-12' });

    await wrap(<MonthReviewScreen />);
    expect(screen.getByText('December 2026')).toBeTruthy();
    expect(screen.getByText('Month review')).toBeTruthy();
    expect(screen.getByText('This jar is still open.')).toBeTruthy();
    expect(screen.getByTestId('review-bar-huquq_allah')).toBeTruthy();
    expect(screen.getByText('1 time resisted')).toBeTruthy();
    expect(screen.getByText('1 tawbah')).toBeTruthy();
    expect(screen.getByText('2 slips, 1 turned to a pearl through tawbah.')).toBeTruthy();
    expect(screen.getByText('Only you see this. It never leaves your phone.')).toBeTruthy();
    expect(screen.getByText('What helped you most this month?')).toBeTruthy();
    expect(screen.getByText('Where did it feel hardest, and what might make it easier?')).toBeTruthy();
    expect(screen.getByText('What one small thing will you carry into next month?')).toBeTruthy();
    expect(screen.getByText('The jar is a mirror for muhasabah, not a measure of what Allah accepts.')).toBeTruthy();
    // Prompts are read-only: there is nowhere to type.
    expect(screen.queryByPlaceholderText('Write a few words, if you like')).toBeNull();

    await fireEvent.press(screen.getByTestId('review-make-tawbah'));
    expect(routerMock.router.push).toHaveBeenCalledWith(expect.stringMatching(/^\/tawbah\//));
  });

  test('no slips, no slip card; a sealed jar shows its seal date', async () => {
    t.store.getState().logDone(habitId(t, 'water'), 8);
    t.setNow('2027-01-02');
    t.store.getState().refreshToday();
    setParams({ periodKey: '2026-12' });
    await wrap(<MonthReviewScreen />);
    expect(screen.queryByTestId('review-slips')).toBeNull();
    expect(screen.getByText(/^Sealed /)).toBeTruthy();
    expect(screen.getByTestId('review-best')).toBeTruthy();
  });

  test('a malformed key gets a kind message and a way back', async () => {
    setParams({ periodKey: 'nope' });
    await wrap(<MonthReviewScreen />);
    expect(screen.getByText('This jar could not be found')).toBeTruthy();
    await fireEvent.press(screen.getByText('Back to the shelf'));
    expect(routerMock.router.back).toHaveBeenCalled();
  });
});
