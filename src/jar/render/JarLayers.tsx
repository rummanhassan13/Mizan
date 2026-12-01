/**
 * The still parts of the jar scene, drawn declaratively with Skia:
 * the mihrab niche behind, the back of the glass, and the front of the glass
 * (highlights, frost haze, outline and rim) over the marbles.
 * All coordinates are design units; the parent group scales them.
 */
import {
  BlurMask,
  Circle,
  Group,
  LinearGradient,
  Oval,
  Path,
  RadialGradient,
  RoundedRect,
  Skia,
  type SkPath,
} from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { rgba } from '../colour';
import { HAZE_OPACITY, JAR_CX, JAR_H, SCENE } from '../constants';
import { JAR_SHAPE, MIHRAB } from '../geometry';
import { eightPointStar } from '../glyphs';
import { hashUnit } from '../hash';
import type { SceneColours } from '../styles';

/** Parses an SVG path once per component instance. */
function usePath(d: string): SkPath {
  return useMemo(() => Skia.Path.MakeFromSVGString(d) ?? Skia.Path.Make(), [d]);
}

const STAR = eightPointStar(1);

/** The mihrab niche the jar stands in (scene units). */
export function Mihrab({ colours, scheme }: { colours: SceneColours; scheme: 'light' | 'dark' }) {
  const outer = usePath(MIHRAB.outer);
  const inner = usePath(MIHRAB.inner);
  const star = usePath(STAR);
  const stars = useMemo(
    () =>
      scheme === 'dark'
        ? Array.from({ length: 9 }, (_, i) => ({
            x: 50 + hashUnit(`star${i}`, 'x') * (SCENE.width - 100),
            y: 70 + hashUnit(`star${i}`, 'y') * 120,
            r: 0.6 + hashUnit(`star${i}`, 'r') * 0.9,
          }))
        : [],
    [scheme],
  );
  return (
    <Group>
      <Path path={outer}>
        <LinearGradient
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: SCENE.height }}
          colors={[colours.nicheTop, colours.nicheBottom]}
        />
      </Path>
      {stars.map((s, i) => (
        <Circle key={i} cx={s.x} cy={s.y} r={s.r} color={rgba('#fdf6e3', 0.45)} />
      ))}
      <Path path={outer} style="stroke" strokeWidth={2} color={rgba(colours.archLine, 0.75)} />
      <Path path={inner} style="stroke" strokeWidth={1} color={rgba(colours.archLine, 0.35)} />
      <Group transform={[{ translateX: MIHRAB.apex.x }, { translateY: MIHRAB.apex.y }, { scale: 9 }]}>
        <Path path={star} style="stroke" strokeWidth={0.14} color={rgba(colours.archLine, 0.7)} />
      </Group>
      <Path
        path={`M24 ${MIHRAB.floorY + 1} L${SCENE.width - 24} ${MIHRAB.floorY + 1}`}
        style="stroke"
        strokeWidth={1}
        color={rgba(colours.archLine, 0.3)}
      />
    </Group>
  );
}

/** Shadow and the back of the glass, drawn before the marbles (jar units). */
export function JarBack({ colours }: { colours: SceneColours }) {
  const outer = usePath(JAR_SHAPE.outerPath);
  return (
    <Group>
      <Oval x={JAR_CX - 150} y={JAR_H - 9} width={300} height={18} color={rgba(colours.floorShadow, 0.18)}>
        <BlurMask blur={6} style="normal" />
      </Oval>
      <Path path={outer} color={rgba(colours.glassFill, colours.glassFillAlpha)} />
    </Group>
  );
}

/** Frost blotches for the haze, fixed so the glass looks the same on every open. */
const FROST = Array.from({ length: 7 }, (_, i) => ({
  x: 40 + hashUnit(`frost${i}`, 'x') * 220,
  y: 110 + hashUnit(`frost${i}`, 'y') * 250,
  r: 34 + hashUnit(`frost${i}`, 'r') * 40,
}));

/** Highlights, haze, outline and rim, drawn over the marbles (jar units). */
export function JarFront({ colours, haze }: { colours: SceneColours; haze: number }) {
  const outer = usePath(JAR_SHAPE.outerPath);
  const inner = usePath(JAR_SHAPE.innerPath);
  const step = Math.max(0, Math.min(HAZE_OPACITY.length - 1, Math.round(haze)));
  const frost = HAZE_OPACITY[step];
  const { rim } = JAR_SHAPE;
  return (
    <Group>
      {frost > 0 && (
        <Group clip={inner}>
          <Path path={inner}>
            <RadialGradient
              c={{ x: JAR_CX, y: 250 }}
              r={260}
              colors={[rgba(colours.haze, frost * 0.55), rgba(colours.haze, frost)]}
            />
          </Path>
          {FROST.map((f, i) => (
            <Circle key={i} cx={f.x} cy={f.y} r={f.r} color={rgba(colours.haze, frost * 0.45)}>
              <BlurMask blur={18} style="normal" />
            </Circle>
          ))}
        </Group>
      )}
      {/* Long soft reflection down the left side, a thin one on the right, a glint on the shoulder. */}
      <RoundedRect x={26} y={150} width={16} height={200} r={8}>
        <LinearGradient
          start={{ x: 26, y: 0 }}
          end={{ x: 42, y: 0 }}
          colors={[rgba(colours.highlight, 0.42), rgba(colours.highlight, 0.05)]}
        />
      </RoundedRect>
      <RoundedRect x={262} y={170} width={6} height={130} r={3} color={rgba(colours.highlight, 0.22)} />
      <Path
        path="M58 108 Q76 84 104 72"
        style="stroke"
        strokeWidth={5}
        strokeCap="round"
        color={rgba(colours.highlight, 0.35)}
      />
      <Path path={inner} style="stroke" strokeWidth={1} color={rgba(colours.glassEdge, colours.glassEdgeAlpha * 0.4)} />
      <Path path={outer} style="stroke" strokeWidth={1.8} color={rgba(colours.glassEdge, colours.glassEdgeAlpha)} />
      <RoundedRect x={rim.x} y={rim.y} width={rim.width} height={rim.height} r={rim.r}>
        <LinearGradient
          start={{ x: 0, y: rim.y }}
          end={{ x: 0, y: rim.y + rim.height }}
          colors={[rgba(colours.glassFill, 0.85), rgba(colours.glassEdge, 0.35)]}
        />
      </RoundedRect>
      <RoundedRect
        x={rim.x}
        y={rim.y}
        width={rim.width}
        height={rim.height}
        r={rim.r}
        style="stroke"
        strokeWidth={1.4}
        color={rgba(colours.glassEdge, colours.glassEdgeAlpha)}
      />
    </Group>
  );
}
