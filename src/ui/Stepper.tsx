import { useTranslation } from 'react-i18next';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { tapHaptic } from './feedback';
import { Icon } from './Icon';
import { stepValue } from './logic/controls';
import { Text } from './Text';

export interface StepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Formats the displayed value ("+1 day", "8 glasses"). Defaults to the number. */
  format?: (value: number) => string;
  /** Accessible name ("Hijri date adjustment"). */
  accessibilityLabel?: string;
  disabled?: boolean;
  /** Smaller buttons for use inside list rows. */
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * − value + control. Exposed to screen readers as an adjustable element,
 * so swipe up/down changes the value.
 */
export function Stepper({
  value,
  onChange,
  min = Number.NEGATIVE_INFINITY,
  max = Number.POSITIVE_INFINITY,
  step = 1,
  format,
  accessibilityLabel,
  disabled,
  compact,
  style,
  testID,
}: StepperProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const c = theme.colors;
  const shown = format ? format(value) : String(value);
  const change = (delta: number) => {
    const next = stepValue(value, delta, min, max, step);
    if (next !== value) {
      tapHaptic(theme.haptics);
      onChange(next);
    }
  };
  const size = compact ? 36 : 44;
  const button = (delta: number) => {
    const atLimit = delta < 0 ? value <= min : value >= max;
    return (
      <Pressable
        testID={testID ? `${testID}-${delta < 0 ? 'dec' : 'inc'}` : undefined}
        onPress={() => change(delta)}
        disabled={disabled || atLimit}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={delta < 0 ? t('common.decrease') : t('common.increase')}
        importantForAccessibility="no"
        accessibilityElementsHidden
        style={({ pressed }) => ({
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: pressed ? c.surfaceSunken : c.surface,
          borderWidth: 1,
          borderColor: c.border,
          opacity: disabled || atLimit ? 0.35 : 1,
        })}
      >
        <Icon name={delta < 0 ? 'minus' : 'plus'} size={compact ? 16 : 18} />
      </Pressable>
    );
  };
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: shown }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => change(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      style={[{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }, style]}
    >
      {button(-1)}
      <Text variant="bodyStrong" align="center" style={{ minWidth: compact ? 44 : 64 }}>
        {shown}
      </Text>
      {button(1)}
    </View>
  );
}
