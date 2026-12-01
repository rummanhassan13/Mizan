import { View, type StyleProp, type ViewStyle } from 'react-native';
import type { CategoryKey } from '../engine/types';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export type BadgeTone = 'neutral' | 'accent' | 'success' | 'ember' | 'danger';

export interface BadgeProps {
  label: string;
  tone?: BadgeTone;
  /** Category tint (overrides tone). */
  category?: CategoryKey;
  icon?: IconName;
  /** A solid fill instead of the soft wash. */
  solid?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/** A small status pill: "Expected", "Paused", "Hanafi", a Ramadan countdown chip. */
export function Badge({ label, tone = 'neutral', category, icon, solid, accessibilityLabel, style }: BadgeProps) {
  const theme = useTheme();
  const c = theme.colors;
  let bg: string;
  let fg: string;
  if (category) {
    const cat = c.category[category];
    bg = solid ? cat.base : cat.soft;
    fg = solid ? cat.on : cat.text;
  } else {
    const map: Record<BadgeTone, [string, string, string, string]> = {
      neutral: [c.surfaceSunken, c.textMuted, c.textMuted, c.background],
      accent: [c.accentSoft, c.accentText, c.accent, c.textOnAccent],
      success: [c.successSoft, c.success, c.success, theme.isDark ? c.background : '#FFFFFF'],
      ember: [c.emberSoft, c.danger, c.ember, '#FFFFFF'],
      danger: [c.dangerSoft, c.danger, c.danger, theme.isDark ? c.background : '#FFFFFF'],
    };
    const [softBg, softFg, solidBg, solidFg] = map[tone];
    bg = solid ? solidBg : softBg;
    fg = solid ? solidFg : softFg;
  }
  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel ?? label}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          alignSelf: 'flex-start',
          gap: theme.spacing.xs,
          paddingHorizontal: theme.spacing.sm,
          paddingVertical: 2,
          borderRadius: theme.radii.pill,
          backgroundColor: bg,
        },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={13} color={fg} /> : null}
      <Text variant="caption" color={fg} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}
