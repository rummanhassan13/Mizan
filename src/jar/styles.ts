/**
 * How each marble kind looks, as plain data. The renderer turns a
 * MarbleVisual into Skia paints; keeping it pure lets the tawbah transition
 * interpolate between two looks and lets tests pin the design rules.
 */
import type { CategoryKey, Marble, MarbleKind } from '../engine/types';
import { palette, shadeColour } from '../theme/palette';
import { darken, lighten, mixHex } from './colour';

export type ColorScheme = 'light' | 'dark';

export interface MarbleVisual {
  /** Centre-light, body and edge colours of the radial gradient. */
  light: string;
  base: string;
  dark: string;
  /** Opacity of the marble body (translucency). */
  alpha: number;
  /** Strength of the specular highlight, 0..1. Duller marbles have less. */
  highlight: number;
  /** Strength of the soft light caught at the bottom (glass caustic), 0..1. */
  caustic: number;
  /** Opacity of the thin dark edge that separates marbles. */
  edge: number;
  /** Etched symbol colour and opacity. */
  glyphColor: string;
  glyphAlpha: number;
  /** Inner glow, 0..1 (used mid-tawbah). */
  glow: number;
}

/** Scale applied to the size of the etched glyph relative to the radius. */
export const GLYPH_SCALE = 0.48;

function glass(base: string, alpha: number): MarbleVisual {
  return {
    light: lighten(base, 0.55),
    base,
    dark: darken(base, 0.38),
    alpha,
    highlight: 0.85,
    caustic: 0.45,
    edge: 0.35,
    glyphColor: '#ffffff',
    glyphAlpha: 0.55,
    glow: 0,
  };
}

/** The look of one marble kind in a category shade. */
export function visualFor(
  kind: MarbleKind,
  category: CategoryKey,
  shade: number,
  scheme: ColorScheme = 'light',
): MarbleVisual {
  const tint = shadeColour(category, shade);
  switch (kind) {
    case 'good':
      return glass(tint, 0.94);
    case 'intended':
      return { ...glass(lighten(tint, 0.15), 0.5), highlight: 0.55, caustic: 0.3, edge: 0.2, glyphAlpha: 0.45 };
    case 'resisted':
      // Clear crystal: see-through, cool-tinted edge, a bright shine and the category glyph in its shade.
      return {
        light: '#ffffff',
        base: palette.crystal,
        dark: mixHex(palette.crystal, '#3f6f7a', 0.7),
        alpha: scheme === 'dark' ? 0.6 : 0.5,
        highlight: 1,
        caustic: 0.9,
        edge: 0.6,
        glyphColor: darken(tint, 0.1),
        glyphAlpha: 0.75,
        glow: 0,
      };
    case 'slipped':
      return {
        light: lighten(palette.ember, 0.18),
        base: palette.ember,
        dark: darken(palette.ember, 0.45),
        alpha: 0.97,
        highlight: 0.2,
        caustic: 0.08,
        edge: 0.45,
        glyphColor: '#ffffff',
        glyphAlpha: 0.22,
        glow: 0,
      };
    case 'tawbah':
      return {
        light: '#ffffff',
        base: palette.pearl,
        dark: '#cbbfae',
        alpha: 1,
        highlight: 0.7,
        caustic: 0.35,
        edge: 0.28,
        glyphColor: mixHex('#cbbfae', tint, 0.35),
        glyphAlpha: 0.5,
        glow: 0,
      };
    case 'gold':
      return {
        light: '#fff3c4',
        base: palette.lanternGold,
        dark: '#6f5118',
        alpha: 1,
        highlight: 1,
        caustic: 0.5,
        edge: 0.4,
        glyphColor: '#5a4110',
        glyphAlpha: 0.5,
        glow: 0,
      };
    case 'moon':
      return {
        light: '#ffffff',
        base: '#ece9dd',
        dark: '#b7b2a0',
        alpha: 0.97,
        highlight: 0.6,
        caustic: 0.4,
        edge: 0.25,
        glyphColor: mixHex('#b7b2a0', tint, 0.5),
        glyphAlpha: 0.5,
        glow: 0,
      };
  }
}

/** Shortcut for an engine marble. */
export const visualForMarble = (m: Marble, scheme: ColorScheme = 'light') =>
  visualFor(m.kind, m.categoryKey, m.shade, scheme);

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Blend between two looks; `t` runs 0..1. Used by the tawbah transformation
 * (ember to pearl), adding an inner glow that peaks midway.
 */
export function lerpVisual(a: MarbleVisual, b: MarbleVisual, t: number): MarbleVisual {
  const k = Math.max(0, Math.min(1, t));
  return {
    light: mixHex(a.light, b.light, k),
    base: mixHex(a.base, b.base, k),
    dark: mixHex(a.dark, b.dark, k),
    alpha: lerp(a.alpha, b.alpha, k),
    highlight: lerp(a.highlight, b.highlight, k),
    caustic: lerp(a.caustic, b.caustic, k),
    edge: lerp(a.edge, b.edge, k),
    glyphColor: mixHex(a.glyphColor, b.glyphColor, k),
    glyphAlpha: lerp(a.glyphAlpha, b.glyphAlpha, k),
    glow: Math.max(lerp(a.glow, b.glow, k), Math.sin(Math.PI * k)),
  };
}

/** Stable cache key for a visual (paints are cached per look). */
export function visualKey(v: MarbleVisual): string {
  return [v.light, v.base, v.dark, v.alpha, v.highlight, v.caustic, v.edge, v.glyphColor, v.glyphAlpha, v.glow].join('|');
}

/** Colours for the glass, arch and haze in each scheme. */
export interface SceneColours {
  nicheTop: string;
  nicheBottom: string;
  archLine: string;
  glassFill: string;
  glassFillAlpha: number;
  glassEdge: string;
  glassEdgeAlpha: number;
  highlight: string;
  haze: string;
  floorShadow: string;
}

export function sceneColours(scheme: ColorScheme): SceneColours {
  return scheme === 'dark'
    ? {
        nicheTop: '#08222a',
        nicheBottom: mixHex(palette.nightTeal, '#1a4650', 0.5),
        archLine: palette.lanternGold,
        glassFill: '#bfe3e6',
        glassFillAlpha: 0.07,
        glassEdge: '#d6eef0',
        glassEdgeAlpha: 0.55,
        highlight: '#ffffff',
        haze: '#cfe0e2',
        floorShadow: '#000000',
      }
    : {
        nicheTop: mixHex(palette.parchment, '#d9c9a8', 0.55),
        nicheBottom: mixHex(palette.parchment, '#efe4cc', 0.5),
        archLine: palette.lanternGold,
        glassFill: '#d8eef0',
        glassFillAlpha: 0.22,
        glassEdge: '#6c8f96',
        glassEdgeAlpha: 0.55,
        highlight: '#ffffff',
        haze: '#ffffff',
        floorShadow: '#5a4a2e',
      };
}
