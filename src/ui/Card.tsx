import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import type { SpacingKey } from '../theme/tokens';
import { PressableScale } from './PressableScale';

export interface CardProps {
  children: ReactNode;
  /** `surface` (default), `raised` for emphasis, `sunken` for inset wells, `accent` for gold-washed highlights. */
  tone?: 'surface' | 'raised' | 'sunken' | 'accent';
  padding?: SpacingKey;
  /** Makes the whole card pressable (springy, accessible as a button). */
  onPress?: () => void;
  onLongPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** A quiet rounded surface with a hairline border. */
export function Card({
  children,
  tone = 'surface',
  padding = 'lg',
  onPress,
  onLongPress,
  accessibilityLabel,
  accessibilityHint,
  style,
  testID,
}: CardProps) {
  const theme = useTheme();
  const c = theme.colors;
  const bg = tone === 'raised' ? c.surfaceRaised : tone === 'sunken' ? c.surfaceSunken : tone === 'accent' ? c.accentSoft : c.surface;
  const box: ViewStyle = {
    backgroundColor: bg,
    borderRadius: theme.radii.lg,
    borderWidth: tone === 'sunken' ? 0 : 1,
    borderColor: tone === 'accent' ? c.accent : c.border,
    padding: theme.spacing[padding],
  };
  if (!onPress && !onLongPress) {
    return (
      <View testID={testID} style={[box, style]}>
        {children}
      </View>
    );
  }
  return (
    <PressableScale
      testID={testID}
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      pressedScale={0.985}
      style={style}
      contentStyle={box}
    >
      {children}
    </PressableScale>
  );
}
