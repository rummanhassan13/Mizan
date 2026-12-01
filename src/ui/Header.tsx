import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { MIN_TOUCH } from '../theme/tokens';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface HeaderAction {
  icon: IconName;
  accessibilityLabel: string;
  onPress: () => void;
  testID?: string;
}

export interface HeaderProps {
  title?: string;
  /** Small line above (overline) or below the title, e.g. the dates. */
  subtitle?: string;
  subtitlePosition?: 'above' | 'below';
  /** Shows a back button (chevron mirrored in RTL). */
  onBack?: () => void;
  /** Up to three icon buttons at the end edge. */
  actions?: readonly HeaderAction[];
  /** Replace the end actions with any element. */
  trailing?: ReactNode;
  /** `large` for screen titles (Fraunces/Nastaliq title size), `compact` for sub-screens. */
  size?: 'large' | 'compact';
  style?: StyleProp<ViewStyle>;
}

/**
 * Screen header: optional back button at the start, title (+ subtitle), and
 * icon actions at the end. Uses start/end layout so it flips in Urdu.
 */
export function Header({ title, subtitle, subtitlePosition = 'below', onBack, actions, trailing, size = 'large', style }: HeaderProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const c = theme.colors;
  const sub = subtitle ? (
    <Text variant={subtitlePosition === 'above' ? 'overline' : 'caption'} tone="muted">
      {subtitle}
    </Text>
  ) : null;
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, minHeight: MIN_TOUCH, paddingVertical: theme.spacing.sm }, style]}>
      {onBack ? (
        <IconButton icon="back" accessibilityLabel={t('common.back')} onPress={onBack} />
      ) : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        {subtitlePosition === 'above' ? sub : null}
        {title ? (
          <Text variant={size === 'large' ? 'title' : 'heading'} accessibilityRole="header" numberOfLines={2}>
            {title}
          </Text>
        ) : null}
        {subtitlePosition === 'below' ? sub : null}
      </View>
      {trailing ??
        actions?.slice(0, 3).map((a) => (
          <IconButton key={a.accessibilityLabel} icon={a.icon} accessibilityLabel={a.accessibilityLabel} onPress={a.onPress} testID={a.testID} color={c.text} />
        ))}
    </View>
  );
}

export interface IconButtonProps {
  icon: IconName;
  accessibilityLabel: string;
  onPress: () => void;
  color?: string;
  size?: number;
  disabled?: boolean;
  testID?: string;
}

/** A 48dp round icon button with a quiet pressed state. */
export function IconButton({ icon, accessibilityLabel, onPress, color, size = 22, disabled, testID }: IconButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={4}
      style={({ pressed }) => ({
        width: MIN_TOUCH,
        height: MIN_TOUCH,
        borderRadius: MIN_TOUCH / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? theme.colors.surfaceSunken : 'transparent',
        opacity: disabled ? 0.4 : 1,
      })}
    >
      <Icon name={icon} size={size} color={color ?? theme.colors.text} />
    </Pressable>
  );
}
