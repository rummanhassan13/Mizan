import { memo, useMemo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';
import { crescentPath, patternPath, starField } from './logic/geometry';

export interface PatternBackgroundProps {
  /** Girih / eight-point-star lattice at about 5% opacity (default true). */
  pattern?: boolean;
  /** Night sky: thin crescent and faint stars, dark mode only (default true). */
  sky?: boolean;
  /** Lattice opacity (default 0.05). */
  opacity?: number;
  /** Tile size of the lattice in dp (default 72). */
  tile?: number;
}

/**
 * The quiet backdrop behind every screen: parchment or night teal, a faint
 * geometric lattice, and in dark mode a thin crescent with a few stars.
 * Drawn once per window size (memoised); purely decorative and hidden
 * from screen readers.
 */
export const PatternBackground = memo(function PatternBackground({ pattern = true, sky = true, opacity = 0.05, tile = 72 }: PatternBackgroundProps) {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const c = theme.colors;
  const lattice = useMemo(() => (pattern ? patternPath(width, height, tile) : ''), [pattern, width, height, tile]);
  const showSky = sky && theme.isDark;
  const stars = useMemo(() => (showSky ? starField(width, height) : []), [showSky, width, height]);
  // Crescent sits near the top end corner (mirrors in RTL).
  const moonX = theme.isRTL ? width * 0.16 : width * 0.84;
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: c.background }]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <Svg width={width} height={height}>
        {lattice ? <Path d={lattice} stroke={c.pattern} strokeOpacity={opacity} strokeWidth={1} fill="none" /> : null}
        {showSky
          ? stars.map((s, i) => <Circle key={i} cx={s.x} cy={s.y} r={s.r} fill={c.star} fillOpacity={s.opacity} />)
          : null}
        {showSky ? <Path d={crescentPath(moonX, height * 0.09, 16, 0.3)} fill={c.crescent} fillOpacity={0.75} /> : null}
      </Svg>
    </View>
  );
});
