import { View, type StyleProp, type ViewStyle } from 'react-native';
import type { CategoryKey } from '../engine/types';
import { useTheme } from '../theme/ThemeProvider';
import { tapHaptic } from './feedback';
import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export interface ChipProps {
  label: string;
  /** Selected chips fill with the accent (or category) colour. */
  selected?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  icon?: IconName;
  /** Tints the chip with a category colour family. */
  category?: CategoryKey;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * A small selectable pill: filters, preset pickers, weekday choosers.
 * Announces itself as a checkbox-like toggle when `selected` is set.
 */
export function Chip({
  label,
  selected,
  onPress,
  onLongPress,
  icon,
  category,
  disabled,
  accessibilityLabel,
  accessibilityHint,
  style,
  testID,
}: ChipProps) {
  const theme = useTheme();
  const c = theme.colors;
  const cat = category ? c.category[category] : null;
  const on = !!selected;
  const bg = on ? (cat ? cat.base : c.accent) : cat ? cat.soft : c.surface;
  const fg = on ? (cat ? cat.on : c.textOnAccent) : cat ? cat.text : c.text;
  return (
    <PressableScale
      testID={testID}
      onPress={() => {
        tapHaptic(theme.haptics);
        onPress?.();
      }}
      onLongPress={onLongPress}
      disabled={disabled}
      accessibilityRole={selected === undefined ? 'button' : 'checkbox'}
      accessibilityState={{ checked: selected === undefined ? undefined : on, disabled }}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      style={style}
      contentStyle={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.xs,
        minHeight: 40,
        paddingHorizontal: theme.spacing.md,
        paddingVertical: theme.spacing.xs,
        borderRadius: theme.radii.pill,
        backgroundColor: bg,
        borderWidth: 1,
        borderColor: on ? bg : cat ? 'transparent' : c.border,
        opacity: disabled ? 0.45 : 1,
      }}
    >
      {on && !icon ? <Icon name="check" size={16} color={fg} /> : null}
      {icon ? <Icon name={icon} size={16} color={fg} /> : null}
      <View style={{ flexShrink: 1 }}>
        <Text variant="label" color={fg} numberOfLines={2}>
          {label}
        </Text>
      </View>
    </PressableScale>
  );
}
