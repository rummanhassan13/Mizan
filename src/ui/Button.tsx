import { ActivityIndicator, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme, type Theme } from '../theme/ThemeProvider';
import { MIN_TOUCH } from '../theme/tokens';
import { tapHaptic } from './feedback';
import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Leading icon (sits at the start edge, mirrored in RTL where directional). */
  icon?: IconName;
  /** Trailing icon. */
  iconEnd?: IconName;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  reducedMotion?: boolean;
  testID?: string;
}

function colorsFor(theme: Theme, variant: ButtonVariant) {
  const c = theme.colors;
  switch (variant) {
    case 'primary':
      return { bg: c.accent, fg: c.textOnAccent, border: c.accent };
    case 'secondary':
      return { bg: c.surface, fg: c.text, border: c.borderStrong };
    case 'danger':
      return { bg: c.ember, fg: '#FFFFFF', border: c.ember };
    default:
      return { bg: 'transparent', fg: c.accentText, border: 'transparent' };
  }
}

const HEIGHT: Record<ButtonSize, number> = { sm: 36, md: MIN_TOUCH, lg: 56 };

/** Themed button: primary (lantern gold), secondary (outlined), ghost (text) and danger (ember). */
export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  iconEnd,
  loading = false,
  disabled = false,
  fullWidth = false,
  accessibilityLabel,
  accessibilityHint,
  style,
  reducedMotion,
  testID,
}: ButtonProps) {
  const theme = useTheme();
  const { bg, fg, border } = colorsFor(theme, variant);
  const inactive = disabled || loading;
  const iconSize = size === 'sm' ? 16 : 20;
  return (
    <PressableScale
      testID={testID}
      onPress={() => {
        tapHaptic(theme.haptics);
        onPress?.();
      }}
      disabled={inactive}
      reducedMotion={reducedMotion}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      hitSlop={size === 'sm' ? 6 : 0}
      style={[fullWidth ? { alignSelf: 'stretch' } : { alignSelf: 'flex-start' }, style]}
      contentStyle={{
        minHeight: HEIGHT[size],
        paddingHorizontal: size === 'sm' ? theme.spacing.md : theme.spacing.xl,
        paddingVertical: theme.spacing.xs,
        borderRadius: theme.radii.pill,
        backgroundColor: bg,
        borderWidth: variant === 'secondary' ? 1 : 0,
        borderColor: border,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.spacing.sm,
        opacity: disabled ? 0.45 : 1,
      }}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={iconSize} color={fg} /> : null}
          <View style={{ flexShrink: 1 }}>
            <Text variant={size === 'sm' ? 'label' : 'bodyStrong'} color={fg} numberOfLines={2} align="center">
              {label}
            </Text>
          </View>
          {iconEnd ? <Icon name={iconEnd} size={iconSize} color={fg} /> : null}
        </>
      )}
    </PressableScale>
  );
}
