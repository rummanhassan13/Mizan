import { useId, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { gregorianMonthName, hijriMonthName, periodLabel } from '../../../calendar/hijri';
import { useLanguage } from '../../../i18n';
import { MiniJar } from '../../../jar';
import { useTheme, withAlpha } from '../../../theme';
import { PressableScale } from '../../../ui';
import {
  archPath,
  boardGeometry,
  grainPaths,
  mirrorX,
  nicheBox,
  plankTop,
  woodTones,
  type Niche,
  type NicheBox,
  type ShelfSection,
} from '../layout';
import { useJarMarbles } from '../useJarMarbles';
import { useShelfStrings } from '../useShelfStrings';

export interface ShelfBoardProps {
  section: ShelfSection;
  width: number;
  onOpen: (periodKey: string) => void;
  testID?: string;
}

/**
 * One year of the shelf: a carved-wood board with twelve arched niches.
 * Sealed jars stand in their month's niche, the open jar glows faintly in
 * its own, and the rest are simply empty: nothing marks a month as missed.
 */
export function ShelfBoard({ section, width, onOpen, testID }: ShelfBoardProps) {
  const theme = useTheme();
  const g = useMemo(() => boardGeometry(width), [width]);
  const wood = woodTones(theme.scheme);
  const rawId = useId();
  const id = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const grain = useMemo(() => grainPaths(g.width, g.height, section.year * 13 + (section.mode === 'hijri' ? 7 : 0)), [g, section.year, section.mode]);
  const boxes = section.niches.map((_, i) => nicheBox(g, i));
  const rtl = theme.isRTL;

  if (g.nicheWidth <= 0) return null;

  return (
    <View style={{ width: g.width, height: g.height }} testID={testID}>
      <Svg width={g.width} height={g.height} style={{ position: 'absolute', top: 0, left: 0 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Defs>
          <LinearGradient id={`panel${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={wood.panel} />
            <Stop offset="1" stopColor={wood.panelShade} />
          </LinearGradient>
          <LinearGradient id={`niche${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={wood.nicheLight} />
            <Stop offset="1" stopColor={wood.niche} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={g.width} height={g.height} rx={theme.radii.md} fill={`url(#panel${id})`} />
        {grain.map((d, i) => (
          <Path key={`g${i}`} d={d} stroke={wood.grain} strokeOpacity={0.28} strokeWidth={1} fill="none" />
        ))}
        {boxes.map((b, i) => {
          const m = mirrorX(g, b, rtl);
          const current = section.niches[i].kind === 'current';
          return (
            <Path
              key={`n${i}`}
              d={archPath(m.x, m.y, m.width, m.height)}
              fill={`url(#niche${id})`}
              stroke={current ? withAlpha(theme.colors.accent, 0.75) : withAlpha(wood.plankEdge, 0.6)}
              strokeWidth={current ? 1.5 : 1}
            />
          );
        })}
        {Array.from({ length: g.rows }, (_, r) => {
          const top = plankTop(g, r);
          return (
            <Rect key={`p${r}`} x={g.frame / 2} y={top} width={g.width - g.frame} height={g.plank} rx={2} fill={wood.plank} />
          );
        })}
        {Array.from({ length: g.rows }, (_, r) => {
          const top = plankTop(g, r) + g.plank - 3;
          return <Rect key={`e${r}`} x={g.frame / 2} y={top} width={g.width - g.frame} height={3} fill={wood.plankEdge} />;
        })}
      </Svg>
      {section.niches.map((niche, i) => (
        <NicheSlot key={niche.periodKey} niche={niche} box={boxes[i]} mode={section.mode} onOpen={onOpen} />
      ))}
    </View>
  );
}

interface NicheSlotProps {
  niche: Niche;
  box: NicheBox;
  mode: 'gregorian' | 'hijri';
  onOpen: (periodKey: string) => void;
}

function NicheSlot({ niche, box, mode, onOpen }: NicheSlotProps) {
  const lang = useLanguage();
  const ss = useShelfStrings();
  // `start` follows the layout direction, matching the mirrored arches in the drawing.
  const frame = { position: 'absolute' as const, start: box.x, top: box.y, width: box.width, height: box.height };

  if (niche.kind === 'empty') {
    const month = mode === 'hijri' ? hijriMonthName(niche.month, lang) : gregorianMonthName(niche.month, lang);
    return (
      <View
        style={frame}
        accessible
        accessibilityLabel={ss('emptyNicheMonth', { month })}
        testID={`niche-${niche.periodKey}`}
      />
    );
  }
  return <JarNiche niche={niche} box={box} mode={mode} onOpen={onOpen} frame={frame} />;
}

function JarNiche({ niche, box, mode, onOpen, frame }: NicheSlotProps & { frame: object }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const lang = useLanguage();
  const ss = useShelfStrings();
  const { marbles, positions } = useJarMarbles(niche.periodKey, mode);
  const label = periodLabel(niche.periodKey, mode, lang);
  const sealed = niche.kind === 'sealed';
  const a11y = sealed ? t('shelf.jarA11y', { label }) : ss('currentNicheA11y', { label });
  const jarW = Math.round(box.width * 0.86);
  const jarH = Math.round(box.height * 0.84);

  return (
    <PressableScale
      style={frame}
      contentStyle={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end' }}
      onPress={() => onOpen(niche.periodKey)}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      testID={`niche-${niche.periodKey}`}
    >
      <MiniJar
        marbles={marbles}
        positions={positions}
        width={jarW}
        height={jarH}
        colorScheme={theme.scheme}
        sealed={sealed}
        label={label}
        style={sealed ? undefined : { opacity: 0.85 }}
      />
    </PressableScale>
  );
}
