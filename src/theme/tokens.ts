import type { CategoryKey } from '../engine/types';
import { categoryShades, palette } from './palette';

/**
 * Theme tokens: colours for both schemes, spacing, radii and motion.
 * Pure data so it can be imported anywhere (including tests and the jar renderer).
 */

export type ColorScheme = 'light' | 'dark';
export type ThemePreference = 'system' | 'light' | 'dark';

export interface CategoryColors {
  /** The category's base marble colour (first shade in its family). */
  base: string;
  /** A soft wash of the base colour for chip and badge backgrounds. */
  soft: string;
  /** A readable version of the base for text and icons on the background. */
  text: string;
  /** Text/icon colour placed on top of `base`. */
  on: string;
}

export interface ThemeColors {
  /** Screen background: parchment or night teal. */
  background: string;
  /** Cards, chips, sheets. */
  surface: string;
  /** Elevated surfaces (sheets, pressed-in highlights). */
  surfaceRaised: string;
  /** Inset wells: inputs, segmented control track. */
  surfaceSunken: string;
  text: string;
  textMuted: string;
  textFaint: string;
  /** Text placed on the accent colour. */
  textOnAccent: string;
  border: string;
  borderStrong: string;
  /** Lantern gold. */
  accent: string;
  /** Gold dark/bright enough to use for text on the background. */
  accentText: string;
  accentSoft: string;
  /** Slipped marbles. */
  ember: string;
  emberSoft: string;
  /** Destructive actions and errors (ember, tuned for contrast). */
  danger: string;
  dangerSoft: string;
  success: string;
  successSoft: string;
  /** Pearl (tawbah) and crystal (resisted) marble tones. */
  pearl: string;
  crystal: string;
  /** Stroke colour of the faint background pattern (drawn at ~5% opacity). */
  pattern: string;
  /** Crescent and stars in the dark night sky. */
  crescent: string;
  star: string;
  /** Modal scrim. */
  overlay: string;
  /** Keyboard focus / pressed ring. */
  focus: string;
  category: Record<CategoryKey, CategoryColors>;
}

/** Mixes two `#RRGGBB` colours; `t` = 0 gives `a`, 1 gives `b`. */
export function mix(a: string, b: string, t: number): string {
  const pa = parseHex(a);
  const pb = parseHex(b);
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * Math.min(1, Math.max(0, t))));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

/** `#RRGGBB` plus alpha (0..1) as an `rgba()` string. */
export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.min(1, Math.max(0, alpha))})`;
}

function parseHex(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number];
}

/** Relative luminance (WCAG) of a `#RRGGBB` colour. */
export function luminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two `#RRGGBB` colours (1..21). */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const LIGHT_BG = palette.parchment;
const DARK_BG = palette.nightTeal;
const DARK_TEXT = '#F3ECDD';

/** Mixes `base` toward `toward` in small steps until it reaches `min` contrast on every backdrop. */
function readable(base: string, toward: string, backdrops: readonly string[], min = 4.6): string {
  for (let t = 0; t <= 1.0001; t += 0.05) {
    const c = mix(base, toward, t);
    if (backdrops.every((b) => contrastRatio(c, b) >= min)) return c;
  }
  return toward;
}

function categoryColors(scheme: ColorScheme): Record<CategoryKey, CategoryColors> {
  const out = {} as Record<CategoryKey, CategoryColors>;
  const bg = scheme === 'light' ? LIGHT_BG : DARK_BG;
  const toward = scheme === 'light' ? palette.ink : '#FFFFFF';
  for (const key of Object.keys(categoryShades) as CategoryKey[]) {
    const base = categoryShades[key][0];
    const soft = mix(bg, base, scheme === 'light' ? 0.14 : 0.2);
    out[key] = {
      base,
      soft,
      text: readable(base, toward, [bg, soft]),
      on: contrastRatio(palette.ink, base) >= contrastRatio('#FFFFFF', base) ? palette.ink : '#FFFFFF',
    };
  }
  return out;
}

export const lightColors: ThemeColors = {
  background: LIGHT_BG,
  surface: '#FBF7EE',
  surfaceRaised: '#FFFDF8',
  surfaceSunken: '#EEE5D3',
  text: palette.ink,
  textMuted: '#525B67',
  textFaint: '#7D838B',
  textOnAccent: palette.ink,
  border: withAlpha(palette.ink, 0.12),
  borderStrong: withAlpha(palette.ink, 0.24),
  accent: palette.lanternGold,
  accentText: '#7A5C16',
  accentSoft: mix(LIGHT_BG, palette.lanternGold, 0.2),
  ember: palette.ember,
  emberSoft: mix(LIGHT_BG, palette.ember, 0.12),
  danger: '#8E2A30',
  dangerSoft: mix(LIGHT_BG, palette.ember, 0.12),
  success: '#1F7A5A',
  successSoft: mix(LIGHT_BG, '#1F7A5A', 0.14),
  pearl: palette.pearl,
  crystal: palette.crystal,
  pattern: palette.ink,
  crescent: palette.lanternGold,
  star: palette.lanternGold,
  overlay: withAlpha(palette.nightTeal, 0.45),
  focus: palette.lanternGold,
  category: categoryColors('light'),
};

export const darkColors: ThemeColors = {
  background: DARK_BG,
  surface: '#143C45',
  surfaceRaised: '#1A4752',
  surfaceSunken: '#0A262C',
  text: DARK_TEXT,
  textMuted: '#AFC3C4',
  textFaint: '#7E9A9C',
  textOnAccent: palette.ink,
  border: withAlpha(DARK_TEXT, 0.12),
  borderStrong: withAlpha(DARK_TEXT, 0.26),
  accent: palette.lanternGold,
  accentText: '#DDBE6E',
  accentSoft: mix(DARK_BG, palette.lanternGold, 0.22),
  ember: palette.ember,
  emberSoft: mix(DARK_BG, '#B4474E', 0.25),
  danger: '#E58A8F',
  dangerSoft: mix(DARK_BG, '#B4474E', 0.25),
  success: '#5CC795',
  successSoft: mix(DARK_BG, '#2E9E6F', 0.25),
  pearl: palette.pearl,
  crystal: palette.crystal,
  pattern: '#F6F0E4',
  crescent: '#F1DFAE',
  star: '#F6F0E4',
  overlay: withAlpha('#03181C', 0.6),
  focus: palette.lanternGold,
  category: categoryColors('dark'),
};

/** Colours for a resolved scheme. */
export function colorsFor(scheme: ColorScheme): ThemeColors {
  return scheme === 'dark' ? darkColors : lightColors;
}

/**
 * Resolves the user's theme setting against the system scheme.
 * `system` follows the phone; an unknown system scheme falls back to light.
 */
export function resolveScheme(
  preference: ThemePreference,
  system: ColorScheme | 'unspecified' | null | undefined,
): ColorScheme {
  if (preference === 'light' || preference === 'dark') return preference;
  return system === 'dark' ? 'dark' : 'light';
}

/** 4-point spacing scale. */
export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;
export type SpacingKey = keyof typeof spacing;

/** Screen side gutter. */
export const GUTTER = spacing.lg;

export const radii = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 18,
  xl: 24,
  /** Mihrab-like arch top for niches and sheets. */
  arch: 36,
  pill: 999,
} as const;
export type RadiusKey = keyof typeof radii;

/** Minimum touch target (Material guidance). */
export const MIN_TOUCH = 48;

/** Motion constants; everything collapses to instant/fade under reduced motion. */
export const motion = {
  /** Springy press on chips and buttons. */
  pressScale: 0.96,
  spring: { damping: 15, stiffness: 260, mass: 0.6 },
  durationFast: 140,
  durationBase: 220,
  durationSlow: 420,
} as const;

/** Elevation-free shadow: the app stays flat and quiet; only sheets get a soft lift. */
export function sheetShadow(scheme: ColorScheme) {
  return {
    shadowColor: '#000000',
    shadowOpacity: scheme === 'dark' ? 0.4 : 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 },
    elevation: 12,
  } as const;
}
