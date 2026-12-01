/**
 * <MiniJar/>: a small, static, sealed jar for the shelf niches ("Sent ahead").
 * No physics, sound or animation: marbles are drawn at their saved positions,
 * and any without one are packed deterministically, so a jar never opened on
 * this device still looks right.
 */
import { Canvas, Group, Picture } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import type { Marble } from '../../engine/types';
import { fitContain, MINI_BOX } from '../geometry';
import { placeMarbles } from '../placement';
import type { Positions } from '../plan';
import { type ColorScheme, sceneColours } from '../styles';
import { recordMarbles } from './draw';
import { JarBack, JarFront } from './JarLayers';
import { recordSeal, useLabelFont } from './SealLayer';

export interface MiniJarProps {
  marbles: readonly Marble[];
  /** Saved positions for this jar (from JarView's onPositionsSettled). */
  positions?: Readonly<Positions> | null;
  width: number;
  height: number;
  colorScheme?: ColorScheme;
  /** Cork and label. Default true: shelf jars are sealed. */
  sealed?: boolean;
  /** Label text, e.g. "Rajab 1448". Hidden when the jar is drawn too small to read it. */
  label?: string;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
}

/** Below this scale the label text is unreadable, so only the blank paper is shown. */
const LABEL_MIN_SCALE = 0.28;

export function MiniJar({
  marbles,
  positions,
  width,
  height,
  colorScheme = 'light',
  sealed = true,
  label,
  style,
  accessibilityLabel,
  testID,
}: MiniJarProps) {
  const fit = useMemo(() => fitContain(MINI_BOX.width, MINI_BOX.height, width, height), [width, height]);
  const colours = useMemo(() => sceneColours(colorScheme), [colorScheme]);
  const font = useLabelFont();
  const glyphMinR = 3 / Math.max(fit.scale, 0.01);
  const picture = useMemo(() => {
    const items = placeMarbles(marbles, positions);
    return items.length ? recordMarbles(items, colorScheme, glyphMinR) : null;
  }, [marbles, positions, colorScheme, glyphMinR]);
  const showText = fit.scale >= LABEL_MIN_SCALE;
  const sealLabel = showText ? label : label ? ' ' : undefined;
  // A static picture, not <SealLayer/>: shelf jars never animate the seal.
  const seal = useMemo(
    () => (sealed ? recordSeal(sealLabel, font, colorScheme) : null),
    [sealed, sealLabel, font, colorScheme],
  );

  return (
    <View
      style={[{ width, height }, style]}
      accessible={!!accessibilityLabel}
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    >
      <Canvas style={{ width, height }}>
        <Group
          transform={[
            { translateX: fit.offsetX - MINI_BOX.x * fit.scale },
            { translateY: fit.offsetY - MINI_BOX.y * fit.scale },
            { scale: fit.scale },
          ]}
        >
          <JarBack colours={colours} />
          {picture && <Picture picture={picture} />}
          <JarFront colours={colours} haze={0} />
          {seal && <Picture picture={seal} />}
        </Group>
      </Canvas>
    </View>
  );
}
