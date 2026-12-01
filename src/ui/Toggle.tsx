import { Switch, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { MIN_TOUCH, withAlpha } from '../theme/tokens';
import { tapHaptic } from './feedback';
import { Text } from './Text';

export interface ToggleProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  /** With a label, the whole row is the switch (label + optional hint). */
  label?: string;
  hint?: string;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * A themed on/off switch (native Switch, so it is accessible and RTL-aware).
 * Pass `label` to render a full row; omit it to use as a ListItem trailing control.
 */
export function Toggle({ value, onValueChange, label, hint, disabled, accessibilityLabel, style, testID }: ToggleProps) {
  const theme = useTheme();
  const c = theme.colors;
  const sw = (
    <Switch
      testID={testID}
      value={value}
      onValueChange={(v) => {
        tapHaptic(theme.haptics);
        onValueChange(v);
      }}
      disabled={disabled}
      trackColor={{ false: c.surfaceSunken, true: withAlpha(c.accent, 0.75) }}
      thumbColor={value ? c.accent : theme.isDark ? c.textMuted : '#FFFFFF'}
      ios_backgroundColor={c.surfaceSunken}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={hint}
    />
  );
  if (!label) return sw;
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: MIN_TOUCH }, style]}>
      <View style={{ flex: 1 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Text variant="body">{label}</Text>
        {hint ? (
          <Text variant="caption" tone="muted">
            {hint}
          </Text>
        ) : null}
      </View>
      {sw}
    </View>
  );
}
