import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';
import { ringDash } from './logic/controls';

export interface ProgressRingProps {
  /** 0..1 (clamped). */
  progress: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  /** Rendered in the centre (e.g. a count or a check icon). */
  children?: ReactNode;
}

/** A thin circular progress ring, starting at 12 o'clock and filling in reading direction. */
export function ProgressRing({ progress, size = 30, strokeWidth = 3, color, trackColor, children }: ProgressRingProps) {
  const theme = useTheme();
  const r = (size - strokeWidth) / 2;
  const { circumference, offset } = ringDash(progress, r);
  const c = size / 2;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ scaleX: theme.isRTL ? -1 : 1 }] }}>
        <Circle cx={c} cy={c} r={r} stroke={trackColor ?? theme.colors.border} strokeWidth={strokeWidth} fill="none" />
        <Circle
          cx={c}
          cy={c}
          r={r}
          stroke={color ?? theme.colors.accent}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${c} ${c})`}
        />
      </Svg>
      {children}
    </View>
  );
}
