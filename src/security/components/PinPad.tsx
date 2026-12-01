import { Pressable, View } from 'react-native';
import { useLanguage } from '../../i18n';
import { useTheme } from '../../theme';
import { MIN_TOUCH } from '../../theme/tokens';
import { Button, Icon, Text, tapHaptic, type IconName } from '../../ui';
import { PIN_MAX_LENGTH, PIN_MIN_LENGTH } from '../pin';
import { lockString } from '../strings';

export interface PinPadProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  submitLabel: string;
  /** Extra key in the bottom-start corner, e.g. biometric unlock. */
  extraKey?: { icon: IconName; accessibilityLabel: string; onPress: () => void };
  disabled?: boolean;
  /** True while a check is running: keeps the keys, shows the button as loading. */
  busy?: boolean;
  testID?: string;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;
const KEY_SIZE = 72;

/**
 * A calm PIN keypad: dots for progress, 0–9 keys, delete, and an explicit
 * submit button (PINs are 4 to 6 digits, so nothing auto-submits and a short
 * prefix never counts as a wrong try). The keypad stays left-to-right in Urdu,
 * like a phone dial pad.
 */
export function PinPad({ value, onChange, onSubmit, submitLabel, extraKey, disabled, busy, testID }: PinPadProps) {
  const theme = useTheme();
  const lang = useLanguage();
  const c = theme.colors;
  const dots = Math.max(PIN_MIN_LENGTH, value.length);

  const press = (digit: string) => {
    if (disabled || busy || value.length >= PIN_MAX_LENGTH) return;
    tapHaptic(theme.haptics);
    onChange(value + digit);
  };
  const erase = () => {
    if (disabled || busy || value.length === 0) return;
    tapHaptic(theme.haptics);
    onChange(value.slice(0, -1));
  };

  const key = (digit: string) => (
    <Pressable
      key={digit}
      testID={testID ? `${testID}-key-${digit}` : undefined}
      onPress={() => press(digit)}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={lockString(lang, 'digit', { digit })}
      style={({ pressed }) => ({
        width: KEY_SIZE,
        height: KEY_SIZE,
        borderRadius: KEY_SIZE / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? c.surfaceSunken : c.surface,
        borderWidth: 1,
        borderColor: c.border,
        opacity: disabled ? 0.45 : 1,
      })}
    >
      <Text variant="title" style={{ fontFamily: theme.fonts.numeric }} maxFontSizeMultiplier={1.4}>
        {digit}
      </Text>
    </Pressable>
  );

  const iconKey = (icon: IconName, label: string, onPress: () => void, id: string) => (
    <Pressable
      testID={testID ? `${testID}-${id}` : undefined}
      onPress={onPress}
      disabled={disabled && id !== 'extra'}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        width: KEY_SIZE,
        height: KEY_SIZE,
        borderRadius: KEY_SIZE / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? c.surfaceSunken : 'transparent',
      })}
    >
      <Icon name={icon} size={26} color={c.textMuted} />
    </Pressable>
  );

  const gap = theme.spacing.lg;
  const rows = [KEYS.slice(0, 3), KEYS.slice(3, 6), KEYS.slice(6, 9)];

  return (
    <View style={{ alignItems: 'center', gap: theme.spacing.xl }}>
      <View
        accessible
        accessibilityRole="text"
        accessibilityLabel={lockString(lang, 'progress', { count: value.length })}
        accessibilityLiveRegion="polite"
        style={{ flexDirection: 'row', direction: 'ltr', gap: theme.spacing.md, minHeight: 16 }}
        testID={testID ? `${testID}-dots` : undefined}
      >
        {Array.from({ length: dots }, (_, i) => (
          <View
            key={i}
            style={{
              width: 14,
              height: 14,
              borderRadius: 7,
              borderWidth: 1.5,
              borderColor: i < value.length ? c.accent : c.borderStrong,
              backgroundColor: i < value.length ? c.accent : 'transparent',
            }}
          />
        ))}
      </View>

      <View style={{ gap, direction: 'ltr' }}>
        {rows.map((row, i) => (
          <View key={i} style={{ flexDirection: 'row', gap }}>
            {row.map(key)}
          </View>
        ))}
        <View style={{ flexDirection: 'row', gap }}>
          {extraKey ? iconKey(extraKey.icon, extraKey.accessibilityLabel, extraKey.onPress, 'extra') : <View style={{ width: KEY_SIZE }} />}
          {key('0')}
          {iconKey('back', lockString(lang, 'deleteDigit'), erase, 'delete')}
        </View>
      </View>

      <Button
        label={submitLabel}
        onPress={onSubmit}
        disabled={disabled || value.length < PIN_MIN_LENGTH}
        loading={busy}
        size="lg"
        style={{ minWidth: KEY_SIZE * 3 + gap * 2, minHeight: MIN_TOUCH }}
        testID={testID ? `${testID}-submit` : undefined}
      />
    </View>
  );
}
