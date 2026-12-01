import Svg, { Path } from 'react-native-svg';
import { CATEGORY_GLYPHS } from '../jar/glyphs';
import type { CategoryKey } from '../engine/types';
import { useTheme } from '../theme/ThemeProvider';

/**
 * A small stroked icon set drawn with react-native-svg (no icon font
 * dependency). Paths live in a 24×24 box. Directional icons (`back`,
 * `forward`, `chevron`) mirror automatically in RTL layouts.
 */
const PATHS = {
  back: 'M15 5l-7 7 7 7',
  forward: 'M9 5l7 7-7 7',
  chevron: 'M9 6l6 6-6 6',
  chevronDown: 'M6 9l6 6 6-6',
  chevronUp: 'M6 15l6-6 6 6',
  close: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  settings:
    'M12 9a3 3 0 100 6 3 3 0 000-6zM12 2.5v2.6M12 18.9v2.6M4.3 4.3l1.9 1.9M17.8 17.8l1.9 1.9M2.5 12h2.6M18.9 12h2.6M4.3 19.7l1.9-1.9M17.8 6.2l1.9-1.9',
  shelf: 'M4 20h16M6 20V9a6 6 0 0112 0v11M9 20v-6h6v6',
  moon: 'M20 14.5A8 8 0 119.5 4a6.5 6.5 0 0010.5 10.5z',
  clock: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  share: 'M12 3v12M7 8l5-5 5 5M5 14v6h14v-6',
  info: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v6M12 7.5v.5',
  edit: 'M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  bell: 'M6 16V11a6 6 0 0112 0v5l2 2H4l2-2zM10 20a2 2 0 004 0',
  location: 'M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21zM12 7a2.5 2.5 0 100 5 2.5 2.5 0 000-5z',
  backup: 'M12 15V4M8 8l4-4 4 4M4 14v6h16v-6',
  restore: 'M12 4v11M8 11l4 4 4-4M4 14v6h16v-6',
  sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z',
  drop: 'M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z',
  undo: 'M9 5L4 10l5 5M4 10h10a5 5 0 010 10h-4',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  jar: 'M9 3h6M9.5 3v2.5C7 6.6 5.5 8.6 5.5 11.5V19a2 2 0 002 2h9a2 2 0 002-2v-7.5c0-2.9-1.5-4.9-4-6V3M8 14.5h.01M12 16.5h.01M15.5 14h.01M10.5 18.5h.01M14 19h.01',
  archive: 'M3.5 5h17v4h-17zM5 9v10h14V9M10 13h4',
  star: 'M12 3l2.1 4.9 5.3.5-4 3.6 1.2 5.2L12 14.6 7.4 17.2l1.2-5.2-4-3.6 5.3-.5z',
} as const;

export type IconName = keyof typeof PATHS | `category:${CategoryKey}`;

const MIRRORED = new Set<IconName>(['back', 'forward', 'chevron', 'undo']);

export interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  /** Icons are decorative by default; pass a label to expose one to screen readers. */
  accessibilityLabel?: string;
}

/** Draws one icon in the current text colour (or `color`). */
export function Icon({ name, size = 22, color, strokeWidth = 1.8, accessibilityLabel }: IconProps) {
  const theme = useTheme();
  const stroke = color ?? theme.colors.text;
  const mirror = MIRRORED.has(name) && theme.isRTL;
  const isCategory = name.startsWith('category:');
  const d = isCategory ? CATEGORY_GLYPHS[name.slice(9) as CategoryKey] : PATHS[name as keyof typeof PATHS];
  return (
    <Svg
      width={size}
      height={size}
      viewBox={isCategory ? '-1.1 -1.1 2.2 2.2' : '0 0 24 24'}
      style={mirror ? { transform: [{ scaleX: -1 }] } : undefined}
      accessible={!!accessibilityLabel}
      accessibilityLabel={accessibilityLabel}
      accessibilityElementsHidden={!accessibilityLabel}
      importantForAccessibility={accessibilityLabel ? 'yes' : 'no-hide-descendants'}
    >
      <Path
        d={d}
        stroke={stroke}
        strokeWidth={isCategory ? (strokeWidth / 24) * 2.2 : strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}
