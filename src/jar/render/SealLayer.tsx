/**
 * The month seal: a cork in the neck and a handwritten-style paper label
 * ("Rajab 1448"). Static when the jar is already sealed; when `playKey`
 * changes the cork presses in, the label unfolds and the text writes itself
 * left to right, then `onEnd` fires. Animated with Reanimated on the UI thread.
 *
 * Shelf jars never animate, so they use `recordSeal()` instead: the same cork
 * and label recorded once into a picture, with no shared or derived values.
 */
import {
  Circle,
  Group,
  LinearGradient,
  PaintStyle,
  Path,
  RoundedRect,
  Skia,
  Text,
  TileMode,
  matchFont,
  useTypeface,
  type SkCanvas,
  type SkFont,
  type SkPicture,
  type SkTypeface,
} from '@shopify/react-native-skia';
import { Fraunces_400Regular_Italic } from '@expo-google-fonts/fraunces/400Regular_Italic';
import { useEffect, useEffectEvent, useMemo, useRef } from 'react';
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

const CORK_COLOURS = ['#a87a4b', '#c99c69', '#8a5f35'];
const PAPER_COLOURS = ['#f8f1e1', '#eadbbd'];
const TWINE = rgba('#8c6a43', 0.9);
const inkFor = (scheme: 'light' | 'dark') => (scheme === 'dark' ? '#2a2117' : '#2b2418');
const twinePath = () => {
  const l = SEAL_GEOMETRY.label;
  return `M${JAR_CX - 46} 40 Q${JAR_CX - 70} 96 ${l.x + 18} ${l.y + 6}`;
};

/** Label text width and the scale that fits it on the paper. */
function measureLabel(font: SkFont | null, text: string): { width: number; scale: number } {
  if (!font || !text) return { width: 0, scale: 1 };
  const width = font.measureText(text).width;
  const max = SEAL_GEOMETRY.textMaxWidth;
  return { width, scale: width > max ? max / width : 1 };
}

function fillPaint(color: string) {
  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setColor(Skia.Color(color));
  return p;
}

function strokePaint(color: string, width: number) {
  const p = fillPaint(color);
  p.setStyle(PaintStyle.Stroke);
  p.setStrokeWidth(width);
  return p;
}

function gradientPaint(start: { x: number; y: number }, end: { x: number; y: number }, colors: string[]) {
  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setShader(Skia.Shader.MakeLinearGradient(start, end, colors.map((c) => Skia.Color(c)), null, TileMode.Clamp));
  return p;
}

function drawSeal(canvas: SkCanvas, text: string, font: SkFont | null, scheme: 'light' | 'dark') {
  const { cork: c, label: l, tilt } = SEAL_GEOMETRY;
  const corkRect = Skia.RRectXY(Skia.XYWHRect(c.x, c.y, c.width, c.height), c.r, c.r);
  canvas.drawRRect(corkRect, gradientPaint({ x: c.x, y: 0 }, { x: c.x + c.width, y: 0 }, CORK_COLOURS));
  const pore = fillPaint(rgba('#5e3f22', 0.45));
  for (const p of PORES) canvas.drawCircle(p.x, p.y, p.r, pore);
  canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(c.x, c.y, c.width, 7), c.r, c.r), fillPaint(rgba('#e3c193', 0.55)));
  canvas.drawRRect(corkRect, strokePaint(rgba('#5e3f22', 0.6), 1.2));
  if (!text) return;

  const twine = Skia.Path.MakeFromSVGString(twinePath());
  if (twine) canvas.drawPath(twine, strokePaint(TWINE, 1.4));
  canvas.save();
  canvas.translate(l.x + l.width / 2, l.y + l.height / 2);
  canvas.rotate((tilt * 180) / Math.PI, 0, 0);
  const paper = Skia.RRectXY(Skia.XYWHRect(-l.width / 2, -l.height / 2, l.width, l.height), 5, 5);
  canvas.drawRRect(paper, gradientPaint({ x: 0, y: -l.height / 2 }, { x: 0, y: l.height / 2 }, PAPER_COLOURS));
  canvas.drawRRect(paper, strokePaint(rgba('#8c6a43', 0.55), 1));
  canvas.drawCircle(-l.width / 2 + 12, -l.height / 2 + 9, 3, fillPaint(rgba('#8c6a43', 0.6)));
  if (font && text.trim()) {
    const m = measureLabel(font, text);
    canvas.scale(m.scale, m.scale);
    canvas.drawText(text, -m.width / 2, LABEL_FONT_SIZE * 0.34, fillPaint(inkFor(scheme)), font);
  }
  canvas.restore();
}

/**
 * The sealed cork and label at rest, recorded once into a picture. Shelf jars
 * draw this instead of mounting `<SealLayer/>`, whose animation graph (three
 * shared values, five derived values) a static jar never uses. A blank label
 * (`' '`) draws the paper without text.
 */
export function recordSeal(label: string | undefined, font: SkFont | null, scheme: 'light' | 'dark'): SkPicture {
  const recorder = Skia.PictureRecorder();
  const canvas = recorder.beginRecording(Skia.XYWHRect(-200, -400, 700, 1000));
  drawSeal(canvas, label ?? '', font, scheme);
  const pic = recorder.finishRecordingAsPicture();
  recorder.dispose?.();
  return pic;
}

/** The Fraunces italic typeface, kept once loaded so shelf jars don't each load the font. */
let cachedTypeface: SkTypeface | null = null;

/** Fraunces italic for the label once loaded, otherwise the system serif. */
export function useLabelFont(size = LABEL_FONT_SIZE): SkFont | null {
  const loaded = useTypeface(cachedTypeface ? null : Fraunces_400Regular_Italic);
  useEffect(() => {
    if (loaded && !cachedTypeface) cachedTypeface = loaded;
  }, [loaded]);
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
  const { cork: c, label: l, tilt } = SEAL_GEOMETRY;

  const playing = useRef(false);
  // Effect events always see the latest callbacks without restarting the animation.
  const fireEnd = useEffectEvent(() => onEnd?.());
  const fireCorkIn = useEffectEvent(() => onCorkIn?.());

  useEffect(() => {
    if (playKey === 0) return;
    playing.current = true;
    const finish = () => {
      playing.current = false;
      fireEnd();
    };
    const corkIn = () => fireCorkIn();
    const done = (finished?: boolean) => {
      'worklet';
      if (finished) scheduleOnRN(finish);
    };
    const corkDown = (finished?: boolean) => {
      'worklet';
      if (finished) scheduleOnRN(corkIn);
    };
    cork.set(0);
    paper.set(0);
    write.set(0);
    if (reducedMotion) {
      cork.set(withTiming(1, { duration: TIMING.sealReduced }, corkDown));
      paper.set(withTiming(1, { duration: TIMING.sealReduced }));
      write.set(withTiming(1, { duration: TIMING.sealReduced }, done));
      return;
    }
    cork.set(withSequence(
      withTiming(1.06, { duration: TIMING.corkPress, easing: Easing.out(Easing.cubic) }, corkDown),
      withTiming(1, { duration: 160, easing: Easing.out(Easing.quad) }),
    ));
    const paperStart = TIMING.corkPress + 120;
    paper.set(withDelay(paperStart, withTiming(1, { duration: TIMING.labelUnfold, easing: Easing.out(Easing.cubic) })));
    write.set(withDelay(
      paperStart + TIMING.labelUnfold,
      withTiming(1, { duration: TIMING.labelWrite, easing: Easing.inOut(Easing.quad) }, done),
    ));
    // Only a new playKey restarts the animation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playKey]);

  useEffect(() => {
    // At rest (not mid-animation) the seal simply follows `sealed`.
    if (playing.current) return;
    const v = sealed ? 1 : 0;
    cork.set(v);
    paper.set(v);
    write.set(v);
  }, [sealed, cork, paper, write]);

  const corkTransform = useDerivedValue(() => {
    const k = cork.get();
    const lift = reducedMotion ? 0 : (1 - Math.min(1, k)) * -110;
    // Past 1 the cork is pressed a little further in, then springs back.
    const press = Math.max(0, k - 1) * 40;
    return [{ translateY: lift + press }];
  });
  const corkOpacity = useDerivedValue(() => (reducedMotion ? cork.get() : Math.min(1, cork.get() * 3)));
  const paperOpacity = useDerivedValue(() => paper.get());
  const paperTransform = useDerivedValue(() => [
    { translateX: l.x + l.width / 2 },
    { translateY: l.y + l.height / 2 },
    { rotate: tilt },
    { scaleX: 0.6 + 0.4 * paper.get() },
    { scaleY: 0.85 + 0.15 * paper.get() },
  ]);

  const text = label ?? '';
  const metrics = useMemo(() => measureLabel(font, text), [font, text]);
  const textW = metrics.width * metrics.scale;
  const writeClip = useDerivedValue(() =>
    Skia.XYWHRect(-textW / 2 - 4, -l.height / 2, (textW + 8) * write.get(), l.height),
  );

  const ink = inkFor(scheme);

  return (
    <Group>
      <Group transform={corkTransform} opacity={corkOpacity}>
        <RoundedRect x={c.x} y={c.y} width={c.width} height={c.height} r={c.r}>
          <LinearGradient start={{ x: c.x, y: 0 }} end={{ x: c.x + c.width, y: 0 }} colors={CORK_COLOURS} />
        </RoundedRect>
        {PORES.map((p, i) => (
          <Circle key={i} cx={p.x} cy={p.y} r={p.r} color={rgba('#5e3f22', 0.45)} />
        ))}
        <RoundedRect x={c.x} y={c.y} width={c.width} height={7} r={c.r} color={rgba('#e3c193', 0.55)} />
        <RoundedRect x={c.x} y={c.y} width={c.width} height={c.height} r={c.r} style="stroke" strokeWidth={1.2} color={rgba('#5e3f22', 0.6)} />
      </Group>
      {!!text && (
        <Group opacity={paperOpacity}>
          <Path path={twinePath()} style="stroke" strokeWidth={1.4} color={TWINE} />
          <Group transform={paperTransform}>
            <RoundedRect x={-l.width / 2} y={-l.height / 2} width={l.width} height={l.height} r={5}>
              <LinearGradient
                start={{ x: 0, y: -l.height / 2 }}
                end={{ x: 0, y: l.height / 2 }}
                colors={PAPER_COLOURS}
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
