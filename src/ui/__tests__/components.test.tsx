import { fireEvent, render, screen } from '@testing-library/react-native';
import { initI18n } from '../../i18n';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { Button } from '../Button';
import { HabitChip } from '../HabitChip';
import { SegmentedControl } from '../SegmentedControl';
import { Stepper } from '../Stepper';
import { TimePicker } from '../TimePicker';

// A tiny Reanimated stand-in: the real module needs native worklets.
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

beforeAll(() => {
  initI18n('en');
});

function wrap(ui: React.ReactElement) {
  return render(<ThemeProvider preference="light" language="en" haptics={false}>{ui}</ThemeProvider>);
}

describe('HabitChip', () => {
  test('long-press is described as undo by default, or as the screen says', async () => {
    const { rerender } = await wrap(
      <HabitChip testID="chip" name="Water" categoryKey="body" kind="good" units={0} target={1} done={false} onLongPress={jest.fn()} />,
    );
    let chip = screen.getByTestId('chip');
    expect(chip.props.accessibilityHint).toMatch(/undo/i);
    expect(chip.props.accessibilityActions).toContainEqual({ name: 'longpress', label: 'Undo' });
    await rerender(
      <ThemeProvider preference="light" language="en" haptics={false}>
        <HabitChip testID="chip" name="Water" categoryKey="body" kind="good" units={0} target={1} done={false} onLongPress={jest.fn()} longPressLabel="More options" longPressHint="Opens options" />
      </ThemeProvider>,
    );
    chip = screen.getByTestId('chip');
    expect(chip.props.accessibilityHint).toBe('Opens options');
    expect(chip.props.accessibilityActions).toContainEqual({ name: 'longpress', label: 'More options' });
  });

  test('good habit logs on tap and undoes on long-press', async () => {
    const onPress = jest.fn();
    const onLongPress = jest.fn();
    await wrap(
      <HabitChip testID="chip" name="Morning adhkar" categoryKey="huquq_allah" kind="good" units={0} target={1} done={false} onPress={onPress} onLongPress={onLongPress} />,
    );
    const chip = screen.getByLabelText(/Morning adhkar\. Not done yet\. Tap to log\./);
    await fireEvent.press(chip);
    expect(onPress).toHaveBeenCalledTimes(1);
    await fireEvent(chip, 'longPress');
    expect(onLongPress).toHaveBeenCalledTimes(1);
  });

  test('count habit shows progress text', async () => {
    await wrap(<HabitChip name="Water" categoryKey="body" kind="good" units={3} target={8} done={false} />);
    expect(screen.getByText('3 of 8')).toBeTruthy();
  });

  test('salah shows prayers logged', async () => {
    await wrap(<HabitChip name="Five daily salah" categoryKey="huquq_allah" kind="good" units={2} target={5} marblePerUnit done={false} />);
    expect(screen.getByText('2 of 5 prayers')).toBeTruthy();
  });

  test('bad habit has Resisted and Slipped buttons', async () => {
    const onResisted = jest.fn();
    const onSlipped = jest.fn();
    const onTawbah = jest.fn();
    await wrap(
      <HabitChip
        name="Backbiting"
        categoryKey="huquq_ibad"
        kind="bad"
        units={0}
        target={1}
        done={false}
        resisted={1}
        slipped={1}
        tawbahPending
        onResisted={onResisted}
        onSlipped={onSlipped}
        onMakeTawbah={onTawbah}
      />,
    );
    await fireEvent.press(screen.getByLabelText('Log resisted for Backbiting'));
    await fireEvent.press(screen.getByLabelText('Log slipped for Backbiting'));
    await fireEvent.press(screen.getByText('Make tawbah'));
    expect(onResisted).toHaveBeenCalled();
    expect(onSlipped).toHaveBeenCalled();
    expect(onTawbah).toHaveBeenCalled();
    expect(screen.getByText('Resisted 1 · Slipped 1')).toBeTruthy();
  });
});

describe('controls', () => {
  test('Button presses and respects disabled', async () => {
    const onPress = jest.fn();
    const { rerender } = await wrap(<Button label="Save" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    await rerender(
      <ThemeProvider preference="light" language="en" haptics={false}>
        <Button label="Save" onPress={onPress} disabled />
      </ThemeProvider>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('Stepper clamps at its limits', async () => {
    const onChange = jest.fn();
    await wrap(<Stepper testID="s" value={2} min={-2} max={2} onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('s-inc', { includeHiddenElements: true }));
    expect(onChange).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('s-dec', { includeHiddenElements: true }));
    expect(onChange).toHaveBeenCalledWith(1);
  });

  test('TimePicker wraps hours and steps minutes', async () => {
    const onChange = jest.fn();
    await wrap(<TimePicker testID="t" value="23:55" onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('t-hours-inc', { includeHiddenElements: true }));
    expect(onChange).toHaveBeenLastCalledWith('00:55');
    await fireEvent.press(screen.getByTestId('t-minutes-inc', { includeHiddenElements: true }));
    expect(onChange).toHaveBeenLastCalledWith('23:00');
  });

  test('SegmentedControl changes value', async () => {
    const onChange = jest.fn();
    await wrap(
      <SegmentedControl
        testID="seg"
        value="system"
        onChange={onChange}
        segments={[
          { value: 'system', label: 'Match phone' },
          { value: 'dark', label: 'Night' },
        ]}
      />,
    );
    await fireEvent.press(screen.getByTestId('seg-dark'));
    expect(onChange).toHaveBeenCalledWith('dark');
  });
});
