import { useTranslation } from 'react-i18next';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { parseClock, setClockPart } from './logic/controls';
import { Stepper } from './Stepper';
import { Text } from './Text';

export interface TimePickerProps {
  /** `HH:MM`, 24-hour. Invalid values show as 00:00. */
  value: string;
  onChange: (value: string) => void;
  /** Minute step (default 5). */
  minuteStep?: number;
  label?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * A dependency-free HH:MM picker: an hour stepper and a minute stepper,
 * both wrapping around (23 → 00, 55 → 00). Digits stay left-to-right in Urdu.
 */
export function TimePicker({ value, onChange, minuteStep = 5, label, disabled, style, testID }: TimePickerProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const parts = parseClock(value) ?? { hours: 0, minutes: 0 };
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    <View testID={testID} style={[{ gap: theme.spacing.xs }, style]}>
      {label ? (
        <Text variant="label" tone="muted">
          {label}
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, flexWrap: 'wrap' }}>
        <Stepper
          testID={testID ? `${testID}-hours` : undefined}
          value={parts.hours}
          // Wrap: stepping past 23 or below 0 goes round the clock.
          min={-1}
          max={24}
          onChange={(h) => onChange(setClockPart(value, 'hours', h))}
          format={pad}
          accessibilityLabel={`${label ? `${label}, ` : ''}${t('timePicker.hours')}`}
          disabled={disabled}
          compact
        />
        <Text variant="heading" style={{ writingDirection: 'ltr' }} importantForAccessibility="no">
          :
        </Text>
        <Stepper
          testID={testID ? `${testID}-minutes` : undefined}
          value={parts.minutes}
          min={-minuteStep}
          max={60}
          step={minuteStep}
          onChange={(m) => onChange(setClockPart(value, 'minutes', m))}
          format={pad}
          accessibilityLabel={`${label ? `${label}, ` : ''}${t('timePicker.minutes')}`}
          disabled={disabled}
          compact
        />
      </View>
    </View>
  );
}
