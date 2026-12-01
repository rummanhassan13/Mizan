import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { tapHaptic } from './feedback';
import { Text } from './Text';

export interface Segment<T extends string> {
  value: T;
  label: string;
  accessibilityLabel?: string;
}

export interface SegmentedControlProps<T extends string> {
  segments: readonly Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Accessible name of the whole group ("Theme"). */
  accessibilityLabel?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * A row of mutually exclusive options (theme, month mode, good/bad).
 * Announced as a radio group; segments wrap labels instead of truncating.
 */
export function SegmentedControl<T extends string>({
  segments,
  value,
  onChange,
  accessibilityLabel,
  disabled,
  style,
  testID,
}: SegmentedControlProps<T>) {
  const theme = useTheme();
  const c = theme.colors;
  return (
    <View
      testID={testID}
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={[
        {
          flexDirection: 'row',
          padding: 3,
          borderRadius: theme.radii.md,
          backgroundColor: c.surfaceSunken,
          gap: 3,
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}
    >
      {segments.map((s) => {
        const selected = s.value === value;
        return (
          <Pressable
            key={s.value}
            testID={testID ? `${testID}-${s.value}` : undefined}
            disabled={disabled}
            onPress={() => {
              if (selected) return;
              tapHaptic(theme.haptics);
              onChange(s.value);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected, checked: selected, disabled }}
            accessibilityLabel={s.accessibilityLabel ?? s.label}
            style={{
              flex: 1,
              minHeight: 40,
              paddingHorizontal: theme.spacing.sm,
              paddingVertical: theme.spacing.xs,
              borderRadius: theme.radii.sm,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: selected ? c.surfaceRaised : 'transparent',
              borderWidth: selected ? 1 : 0,
              borderColor: c.border,
            }}
          >
            <Text variant="label" tone={selected ? 'default' : 'muted'} align="center">
              {s.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
