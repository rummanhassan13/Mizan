import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { eightPointStarPath } from './logic/geometry';
import { Text } from './Text';

export interface EmptyStateProps {
  title: string;
  body?: string;
  /** An icon in the centre of the star; or pass `art` for custom artwork. */
  icon?: IconName;
  art?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}

/** A gentle placeholder: a faint eight-point star, a title, a line of help and an optional action. */
export function EmptyState({ title, body, icon, art, actionLabel, onAction, style }: EmptyStateProps) {
  const theme = useTheme();
  const c = theme.colors;
  return (
    <View style={[{ alignItems: 'center', gap: theme.spacing.md, paddingVertical: theme.spacing.xxl, paddingHorizontal: theme.spacing.xl }, style]}>
      {art ?? (
        <View style={{ width: 88, height: 88, alignItems: 'center', justifyContent: 'center' }} importantForAccessibility="no-hide-descendants">
          <Svg width={88} height={88} style={{ position: 'absolute' }}>
            <Path d={eightPointStarPath(44, 44, 40)} stroke={c.accent} strokeOpacity={0.5} strokeWidth={1.2} fill={c.accentSoft} />
          </Svg>
          {icon ? <Icon name={icon} size={28} color={c.accentText} /> : null}
        </View>
      )}
      <Text variant="heading" align="center" accessibilityRole="header">
        {title}
      </Text>
      {body ? (
        <Text variant="body" tone="muted" align="center">
          {body}
        </Text>
      ) : null}
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} style={{ alignSelf: 'center' }} /> : null}
    </View>
  );
}
