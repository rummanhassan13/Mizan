/**
 * The month seal: a cork in the neck and a handwritten-style paper label
 * ("Rajab 1448"). Static when the jar is already sealed; when `playKey`
 * changes the cork presses in, the label unfolds and the text writes itself
 * left to right, then `onEnd` fires. Animated with Reanimated on the UI thread.
 */
import {
  Circle,
  Group,
  LinearGradient,
  Path,
  RoundedRect,
  Skia,
  Text,
  matchFont,
  useTypeface,
  type SkFont,
  type SkTypeface,
} from '@shopify/react-native-skia';
import { Fraunces_400Regular_Italic } from '@expo-google-fonts/fraunces/400Regular_Italic';
import { useEffect, useMemo, useRef } from 'react';
import {
  Easing,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { rgba } from '../colour';
import { JAR_CX, TIMING } from '../constants';
import { JAR_SHAPE } from '../geometry';
import { hashUnit } from '../hash';

/** Base size of the label text in design units; long labels are scaled down to fit. */
const LABEL_FONT_SIZE = 26;

/** Where the cork and label sit, in jar units. */
export const SEAL_GEOMETRY = (() => {
  const { neck } = JAR_SHAPE;
  const corkW = neck.right - neck.left + 10;
  const cork = { x: JAR_CX - corkW / 2, y: -22, width: corkW, height: 50, r: 8 };
  const label = { x: JAR_CX - 80, y: 150, width: 160, height: 50 };
  return { cork, label, textMaxWidth: label.width - 24, tilt: -0.045 };
})();

const PORES = Array.from({ length: 14 }, (_, i) => ({
  x: SEAL_GEOMETRY.cork.x + 8 + hashUnit(`pore${i}`, 'x') * (SEAL_GEOMETRY.cork.width - 16),
  y: SEAL_GEOMETRY.cork.y + 8 + hashUnit(`pore${i}`, 'y') * 22,
  r: 0.8 + hashUnit(`pore${i}`, 'r') * 1.3,
}));

/** The Fraunces italic typeface, kept once loaded so shelf jars don't each load the font. */
let cachedTypeface: SkTypeface | null = null;

/** Fraunces italic for the label once loaded, otherwise the system serif. */
export function useLabelFont(size = LABEL_FONT_SIZE): SkFont | null {
  const loaded = useTypeface(cachedTypeface ? null : Fraunces_400Regular_Italic);
  if (loaded && !cachedTypeface) cachedTypeface = loaded;
  const typeface = cachedTypeface ?? loaded;
  return useMemo(() => {
    if (typeface) return Skia.Font(typeface, size);
    try {
      return matchFont({ fontFamily: 'serif', fontSize: size, fontStyle: 'italic', fontWeight: 'normal' });
    } catch {
      return null;
    }
  }, [typeface, size]);
}

export interface SealLayerProps {
  /** Show the cork and label at rest (ignored while the animation plays). */
  sealed: boolean;
  label?: string;
  /** Increment to play the seal animation from the start; 0 means never played. */
  playKey: number;
  reducedMotion: boolean;
  font: SkFont | null;
  scheme: 'light' | 'dark';
  /** Fires when the cork touches down (for the cork sound). */
  onCorkIn?: () => void;
  onEnd?: () => void;
}

export function SealLayer({ sealed, label, playKey, reducedMotion, font, scheme, onCorkIn, onEnd }: SealLayerProps) {
  const initial = playKey === 0 && sealed ? 1 : 0;
  const cork = useSharedValue(initial);
  const paper = useSharedValue(initial);
  const write = useSharedValue(initial);
  const { cork: c, label: l, textMaxWidth, tilt } = SEAL_GEOMETRY;

  const playing = useRef(false);
  const latest = useRef({ onEnd, onCorkIn });
  latest.current = { onEnd, onCorkIn };

  useEffect(() => {
    if (playKey === 0) return;
    playing.current = true;
    const finish = () => {
      playing.current = false;
      latest.current.onEnd?.();
    };
    const corkIn = () => latest.current.onCorkIn?.();
    const done = (finished?: boolean) => {
      'worklet';
      if (finished) scheduleOnRN(finish);
    };
    const corkDown = (finished?: boolean) => {
      'worklet';
      if (finished) scheduleOnRN(corkIn);
    };
    cork.value = 0;
    paper.value = 0;
    write.value = 0;
    if (reducedMotion) {
      cork.value = withTiming(1, { duration: TIMING.sealReduced }, corkDown);
      paper.value = withTiming(1, { duration: TIMING.sealReduced });
      write.value = withTiming(1, { duration: TIMING.sealReduced }, done);
      return;
    }
    cork.value = withSequence(
      withTiming(1.06, { duration: TIMING.corkPress, easing: Easing.out(Easing.cubic) }, corkDown),
      withTiming(1, { duration: 160, easing: Easing.out(Easing.quad) }),
    );
    const paperStart = TIMING.corkPress + 120;
    paper.value = withDelay(paperStart, withTiming(1, { duration: TIMING.labelUnfold, easing: Easing.out(Easing.cubic) }));
    write.value = withDelay(
      paperStart + TIMING.labelUnfold,
      withTiming(1, { duration: TIMING.labelWrite, easing: Easing.inOut(Easing.quad) }, done),
    );
    // Only a new playKey restarts the animation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playKey]);

  useEffect(() => {
    // At rest (not mid-animation) the seal simply follows `sealed`.
    if (playing.current) return;
    const v = sealed ? 1 : 0;
    cork.value = v;
    paper.value = v;
    write.value = v;
  }, [sealed, cork, paper, write]);

  const corkTransform = useDerivedValue(() => {
    const k = cork.value;
    const lift = reducedMotion ? 0 : (1 - Math.min(1, k)) * -110;
    // Past 1 the cork is pressed a little further in, then springs back.
    const press = Math.max(0, k - 1) * 40;
    return [{ translateY: lift + press }];
  });
  const corkOpacity = useDerivedValue(() => (reducedMotion ? cork.value : Math.min(1, cork.value * 3)));
  const paperOpacity = useDerivedValue(() => paper.value);
  const paperTransform = useDerivedValue(() => [
    { translateX: l.x + l.width / 2 },
    { translateY: l.y + l.height / 2 },
    { rotate: tilt },
    { scaleX: 0.6 + 0.4 * paper.value },
    { scaleY: 0.85 + 0.15 * paper.value },
  ]);

  const text = label ?? '';
  const metrics = useMemo(() => {
    if (!font || !text) return { width: 0, scale: 1 };
    const width = font.measureText(text).width;
    return { width, scale: width > textMaxWidth ? textMaxWidth / width : 1 };
  }, [font, text, textMaxWidth]);
  const textW = metrics.width * metrics.scale;
  const writeClip = useDerivedValue(() =>
    Skia.XYWHRect(-textW / 2 - 4, -l.height / 2, (textW + 8) * write.value, l.height),
  );

  const ink = scheme === 'dark' ? '#2a2117' : '#2b2418';
  const twine = rgba('#8c6a43', 0.9);

  return (
    <Group>
      <Group transform={corkTransform} opacity={corkOpacity}>
        <RoundedRect x={c.x} y={c.y} width={c.width} height={c.height} r={c.r}>
          <LinearGradient start={{ x: c.x, y: 0 }} end={{ x: c.x + c.width, y: 0 }} colors={['#a87a4b', '#c99c69', '#8a5f35']} />
        </RoundedRect>
        {PORES.map((p, i) => (
          <Circle key={i} cx={p.x} cy={p.y} r={p.r} color={rgba('#5e3f22', 0.45)} />
        ))}
        <RoundedRect x={c.x} y={c.y} width={c.width} height={7} r={c.r} color={rgba('#e3c193', 0.55)} />
        <RoundedRect x={c.x} y={c.y} width={c.width} height={c.height} r={c.r} style="stroke" strokeWidth={1.2} color={rgba('#5e3f22', 0.6)} />
      </Group>
      {!!text && (
        <Group opacity={paperOpacity}>
          <Path
            path={`M${JAR_CX - 46} 40 Q${JAR_CX - 70} 96 ${l.x + 18} ${l.y + 6}`}
            style="stroke"
            strokeWidth={1.4}
            color={twine}
          />
          <Group transform={paperTransform}>
            <RoundedRect x={-l.width / 2} y={-l.height / 2} width={l.width} height={l.height} r={5}>
              <LinearGradient
                start={{ x: 0, y: -l.height / 2 }}
                end={{ x: 0, y: l.height / 2 }}
                colors={['#f8f1e1', '#eadbbd']}
              />
            </RoundedRect>
            <RoundedRect
              x={-l.width / 2}
              y={-l.height / 2}
              width={l.width}
              height={l.height}
              r={5}
              style="stroke"
              strokeWidth={1}
              color={rgba('#8c6a43', 0.55)}
            />
            <Circle cx={-l.width / 2 + 12} cy={-l.height / 2 + 9} r={3} color={rgba('#8c6a43', 0.6)} />
            {font && (
              <Group clip={writeClip}>
                <Group transform={[{ scale: metrics.scale }]}>
                  <Text
                    x={-metrics.width / 2}
                    y={LABEL_FONT_SIZE * 0.34}
                    text={text}
                    font={font}
                    color={ink}
                  />
                </Group>
              </Group>
            )}
          </Group>
        </Group>
      )}
    </Group>
  );
}
