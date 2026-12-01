import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { Share } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { configureContent } from '../../../content';
import { initI18n } from '../../../i18n';
import { bindMizanStore } from '../../../store/hooks';
import { habitId, onboarded, type TestStore } from '../../../store/__tests__/helpers';
import { ThemeProvider } from '../../../theme/ThemeProvider';
import { onHomeEvent, resetHomeEvents } from '../homeEvents';
// jest.mock calls below are hoisted above these imports by babel-jest.
import JarHome from '../../../app/(tabs)/index';
import DailyCard from '../../../app/daily';
import TawbahSheet from '../../../app/tawbah/[logId]';

// The native runtime (expo-sqlite) is never loaded in tests.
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
const mockRouter = routerMock.router;
const setParams = (p: Record<string, string>) => {
  routerMock.__params.current = p;
};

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

jest.mock('../../../jar', () => ({ JarView: () => null, MiniJar: () => null }));
jest.mock('../reminders', () => ({ refreshRemindersSoon: jest.fn() }));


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
  resetHomeEvents();
});

afterAll(() => bindMizanStore(null));

describe('tawbah sheet', () => {
  test('confirming makes tawbah on the slip, tells the jar and goes back', async () => {
    const slip = t.store.getState().logSlipped(habitId(t, 'backbiting'));
    setParams({ logId: slip.log.id });
    const events: string[] = [];
    onHomeEvent((e) => events.push(e.logId));

    await wrap(<TawbahSheet />);
    expect(screen.getByText('Stop')).toBeTruthy();
    expect(screen.getByText('Resolve not to return')).toBeTruthy();
    expect(screen.getByTestId('tawbah-dua')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('tawbah-confirm'));

    const log = t.store.getState().logs.find((l) => l.id === slip.log.id);
    expect(log?.repentedAt).toBeTruthy();
    expect(events).toEqual([slip.log.id]);
    expect(mockRouter.back).toHaveBeenCalled();
  });

  test('an already repented slip gets a kind message and no button', async () => {
    const slip = t.store.getState().logSlipped(habitId(t, 'backbiting'));
    t.store.getState().makeTawbah(slip.log.id);
    setParams({ logId: slip.log.id });
    await wrap(<TawbahSheet />);
    expect(screen.getByText('Already pearl')).toBeTruthy();
    expect(screen.queryByTestId('tawbah-confirm')).toBeNull();
  });

  test('an unknown log gets a kind message', async () => {
    setParams({ logId: 'nope' });
    await wrap(<TawbahSheet />);
    expect(screen.getByText('Nothing to do here')).toBeTruthy();
    await fireEvent.press(screen.getByText('Back to the jar'));
    expect(mockRouter.back).toHaveBeenCalled();
  });
});

describe('daily card', () => {
  afterEach(() => configureContent({ allowUnreviewed: true }));

  test('shows today\'s item with its reference and shares only the pack text', async () => {
    const spy = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    await wrap(<DailyCard />);
    expect(screen.getByText('Report an issue')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('daily-share'));
    expect(spy).toHaveBeenCalledTimes(1);
    const arg = spy.mock.calls[0][0] as { message: string; title: string };
    expect(arg.message).toContain(arg.title);
    expect(arg.message).not.toMatch(/Backbiting|Amina/);
    spy.mockRestore();
  });

  test('without reviewed content, a calm placeholder', async () => {
    configureContent({ allowUnreviewed: false });
    await wrap(<DailyCard />);
    expect(screen.queryByTestId('daily-share')).toBeNull();
    expect(screen.getByText('Today’s reminder will appear once the reviewed content pack is installed.')).toBeTruthy();
  });
});

describe('jar home', () => {
  test('dates, chips, one-tap logging, slip mercy card and long-press undo', async () => {
    await wrap(<JarHome />);
    expect(screen.getByText(/1 December 2026/)).toBeTruthy();
    expect(screen.getByTestId('home-motivation')).toBeTruthy();

    const water = habitId(t, 'water');
    await fireEvent.press(screen.getByTestId(`chip-${water}`));
    expect(t.store.getState().logs.filter((l) => l.habitId === water && !l.undoneAt)).toHaveLength(1);

    const backbiting = habitId(t, 'backbiting');
    await fireEvent.press(screen.getByTestId(`chip-${backbiting}-slipped`));
    expect(screen.getByTestId('home-after-slip')).toBeTruthy();
    await fireEvent.press(screen.getAllByText('Make tawbah')[0]);
    const slip = t.store.getState().logs.find((l) => l.type === 'slipped');
    expect(mockRouter.push).toHaveBeenCalledWith(`/tawbah/${slip?.id}`);

    await fireEvent(screen.getByTestId(`chip-${water}`), 'longPress');
    expect(t.store.getState().logs.filter((l) => l.habitId === water && !l.undoneAt)).toHaveLength(0);
    expect(screen.getByText('Undone. The marble is back in your hand.')).toBeTruthy();
  });

  test('long-press with nothing to undo offers "I intended"', async () => {
    await wrap(<JarHome />);
    const water = habitId(t, 'water');
    await fireEvent(screen.getByTestId(`chip-${water}`), 'longPress');
    await fireEvent.press(screen.getByText('I intended but missed'));
    const logs = t.store.getState().logs.filter((l) => l.habitId === water && !l.undoneAt);
    expect(logs.map((l) => l.type)).toEqual(['intended']);
  });

  test('empty state when there are no habits', async () => {
    for (const h of t.store.getState().habits) t.store.getState().deleteHabit(h.id);
    await wrap(<JarHome />);
    expect(screen.getByText('No habits yet')).toBeTruthy();
    await fireEvent.press(screen.getByText('Add habit'));
    expect(mockRouter.push).toHaveBeenCalledWith('/habit/new');
  });
});
