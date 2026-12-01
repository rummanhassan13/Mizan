/**
 * The tawbah transformation: an ember marble glows from within and turns to
 * a white pearl over about two seconds. Driven by a Reanimated shared value
 * on the UI thread; colours are interpolated with Skia's worklet helpers.
 */
import {
  Circle,
  Group,
  interpolateColors,
  Path,
  RadialGradient,
  Skia,
} from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import { Easing, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { CategoryKey } from '../../engine/types';
import { rgba } from '../colour';
import { TIMING } from '../constants';
import { CATEGORY_GLYPHS } from '../glyphs';
import { GLYPH_SCALE, type MarbleVisual } from '../styles';

export interface TawbahMarbleProps {
  id: string;
  x: number;
  y: number;
  r: number;
  from: MarbleVisual;
  to: MarbleVisual;
  category: CategoryKey;
  showGlyph: boolean;
  reducedMotion: boolean;
  onDone: (id: string) => void;
}

export function TawbahMarble({ id, x, y, r, from, to, category, showGlyph, reducedMotion, onDone }: TawbahMarbleProps) {
  const progress = useSharedValue(0);
  const glyph = useMemo(() => Skia.Path.MakeFromSVGString(CATEGORY_GLYPHS[category]) ?? Skia.Path.Make(), [category]);

  useEffect(() => {
    progress.value = withTiming(
      1,
      {
        duration: reducedMotion ? TIMING.tawbahReduced : TIMING.tawbah,
        easing: Easing.inOut(Easing.cubic),
      },
      (finished) => {
        'worklet';
        if (finished) scheduleOnRN(onDone, id);
      },
    );
    // Run once per marble; a remount restarts it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fromStops = [rgba(from.light, from.alpha), rgba(from.base, from.alpha), rgba(from.dark, from.alpha)];
  const toStops = [rgba(to.light, to.alpha), rgba(to.base, to.alpha), rgba(to.dark, to.alpha)];
  const glyphFrom = rgba(from.glyphColor, from.glyphAlpha);
  const glyphTo = rgba(to.glyphColor, to.glyphAlpha);
  const hiFrom = from.highlight;
  const hiTo = to.highlight;

  const bodyColors = useDerivedValue(() => [
    interpolateColors(progress.value, [0, 1], [fromStops[0], toStops[0]]),
    interpolateColors(progress.value, [0, 1], [fromStops[1], toStops[1]]),
    interpolateColors(progress.value, [0, 1], [fromStops[2], toStops[2]]),
  ]);
  const glyphColor = useDerivedValue(() => interpolateColors(progress.value, [0, 1], [glyphFrom, glyphTo]));
  const glow = useDerivedValue(() => (reducedMotion ? 0 : Math.sin(Math.PI * progress.value)));
  const highlight = useDerivedValue(() => hiFrom + (hiTo - hiFrom) * progress.value);

  return (
    <Group transform={[{ translateX: x }, { translateY: y }, { scale: r }]}>
      <Circle cx={0} cy={0} r={1.8} opacity={glow}>
        <RadialGradient c={{ x: 0, y: 0 }} r={1.8} colors={[rgba('#fff6e0', 0.6), rgba('#fff6e0', 0)]} positions={[0.45, 1]} />
      </Circle>
      <Circle cx={0} cy={0} r={1}>
        <RadialGradient c={{ x: -0.32, y: -0.38 }} r={1.42} colors={bodyColors} positions={[0, 0.55, 1]} />
      </Circle>
      {showGlyph && (
        <Group transform={[{ scale: GLYPH_SCALE }]}>
          <Path path={glyph} style="stroke" strokeWidth={0.16} strokeJoin="round" strokeCap="round" color={glyphColor} />
        </Group>
      )}
      <Circle cx={0} cy={0} r={1} opacity={glow}>
        <RadialGradient c={{ x: 0, y: 0 }} r={0.95} colors={[rgba('#fffaf0', 0.95), rgba('#fffaf0', 0)]} />
      </Circle>
      <Circle cx={0} cy={0} r={1} opacity={highlight}>
        <RadialGradient c={{ x: -0.36, y: -0.44 }} r={0.5} colors={[rgba('#ffffff', 0.92), rgba('#ffffff', 0)]} />
      </Circle>
    </Group>
  );
}
