import type { ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { MIN_TOUCH } from '../theme/tokens';
import { tapHaptic } from './feedback';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface ListItemProps {
  title: string;
  subtitle?: string;
  /** Short value shown at the end edge ("Hanafi", "+1 day"). */
  value?: string;
  /** Icon at the start edge. */
  icon?: IconName;
  /** Any element at the start edge (overrides `icon`). */
  leading?: ReactNode;
  /** Any element at the end edge (a Toggle, Badge…). */
  trailing?: ReactNode;
  /** Shows a chevron (mirrored in RTL) when pressable and no trailing element is given. */
  chevron?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  /** Red title for destructive rows ("Delete everything"). */
  destructive?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** A settings-style row: start icon, title and subtitle, end value or control. */
export function ListItem({
  title,
  subtitle,
  value,
  icon,
  leading,
  trailing,
  chevron,
  onPress,
  onLongPress,
  destructive,
  disabled,
  accessibilityLabel,
  accessibilityHint,
  style,
  testID,
}: ListItemProps) {
  const theme = useTheme();
  const c = theme.colors;
  const pressable = !!(onPress || onLongPress);
  const showChevron = chevron ?? (pressable && !trailing);
  const content = (
    <>
      {leading ?? (icon ? <Icon name={icon} color={destructive ? c.danger : c.textMuted} /> : null)}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="body" tone={destructive ? 'danger' : 'default'}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" tone="muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text variant="label" tone="muted" numberOfLines={2} style={{ maxWidth: '45%' }}>
          {value}
        </Text>
      ) : null}
      {trailing}
      {showChevron ? <Icon name="chevron" size={18} color={c.textFaint} /> : null}
    </>
  );
  const rowStyle: ViewStyle = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    minHeight: MIN_TOUCH + 8,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
    opacity: disabled ? 0.45 : 1,
  };
  if (!pressable) {
    return (
      <View testID={testID} style={[rowStyle, style]} accessible={!trailing} accessibilityLabel={accessibilityLabel}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      onPress={() => {
        tapHaptic(theme.haptics);
        onPress?.();
      }}
      onLongPress={onLongPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? [title, value, subtitle].filter(Boolean).join(', ')}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      android_ripple={{ color: c.border }}
      style={({ pressed }) => [rowStyle, pressed ? { backgroundColor: c.surfaceSunken } : null, style]}
    >
      {content}
    </Pressable>
  );
}

/** A titled group of rows inside a card, for settings screens. */
export function ListSection({ title, footer, children, style }: { title?: string; footer?: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return (
    <View style={[{ gap: theme.spacing.xs }, style]}>
      {title ? (
        <Text variant="overline" tone="muted" accessibilityRole="header" style={{ paddingHorizontal: theme.spacing.xs }}>
          {title}
        </Text>
      ) : null}
      <View
        style={{
          backgroundColor: theme.colors.surface,
          borderRadius: theme.radii.lg,
          borderWidth: 1,
          borderColor: theme.colors.border,
          overflow: 'hidden',
        }}
      >
        {children}
      </View>
      {footer ? (
        <Text variant="caption" tone="muted" style={{ paddingHorizontal: theme.spacing.xs }}>
          {footer}
        </Text>
      ) : null}
    </View>
  );
}
