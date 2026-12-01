import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';
import { maxFontScaleFor, type TextVariant } from '../theme/fonts';
import { useTheme, type Theme } from '../theme/ThemeProvider';
import { textAlignFor, type LogicalAlign } from './logic/controls';

export type TextTone =
  | 'default'
  | 'muted'
  | 'faint'
  | 'accent'
  | 'danger'
  | 'success'
  | 'onAccent'
  | 'inverse';

export interface TextProps extends RNTextProps {
  /** Type scale entry; `arabic` (Amiri) and `urdu` (Nastaliq) are fixed scripts for content text. */
  variant?: TextVariant;
  tone?: TextTone;
  /** Raw colour; overrides `tone`. */
  color?: string;
  /** Logical alignment: `start`/`end` follow reading direction. */
  align?: LogicalAlign;
}

/** Colour for a text tone in the current theme. */
export function toneColor(theme: Theme, tone: TextTone): string {
  const c = theme.colors;
  switch (tone) {
    case 'muted':
      return c.textMuted;
    case 'faint':
      return c.textFaint;
    case 'accent':
      return c.accentText;
    case 'danger':
      return c.danger;
    case 'success':
      return c.success;
    case 'onAccent':
      return c.textOnAccent;
    case 'inverse':
      return c.background;
    default:
      return c.text;
  }
}

/**
 * Themed text. Picks the font for the UI language (Fraunces/Inter in
 * English, Noto Nastaliq Urdu in Urdu), respects system font scaling with a
 * per-variant cap, and aligns by reading direction.
 */
export function Text({ variant = 'body', tone = 'default', color, align, style, ...rest }: TextProps) {
  const theme = useTheme();
  const token = theme.type[variant];
  const scriptRTL = variant === 'arabic' || variant === 'urdu';
  const textIsRTL = scriptRTL || theme.textDirection === 'rtl';
  const base: TextStyle = {
    fontFamily: token.fontFamily,
    fontSize: token.fontSize,
    lineHeight: token.lineHeight,
    letterSpacing: token.letterSpacing,
    color: color ?? toneColor(theme, tone),
    writingDirection: scriptRTL ? 'rtl' : variant === 'numeric' ? 'ltr' : theme.textDirection,
    textAlign: textAlignFor(align ?? (scriptRTL ? 'start' : undefined), textIsRTL, theme.isRTL),
    ...(variant === 'overline' ? { textTransform: theme.language === 'en' ? 'uppercase' : 'none' } : null),
  };
  return <RNText maxFontSizeMultiplier={maxFontScaleFor(variant)} style={[base, style]} {...rest} />;
}
