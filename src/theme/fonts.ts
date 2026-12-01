/**
 * Font family tokens and the text scale.
 *
 * Every face is loaded under its own family name (e.g. `Inter_600SemiBold`),
 * so styles pick a weight by family and never set `fontWeight` (Android
 * ignores weights on custom fonts and may fall back to the system font).
 *
 * Pure: no React or Expo imports. `useAppFonts` in ./useAppFonts.ts loads the files.
 */

export type AppLanguage = 'en' | 'ur';

/** Family names exactly as registered by `useAppFonts`. */
export const FONT = {
  serif: 'Fraunces_400Regular',
  serifSemiBold: 'Fraunces_600SemiBold',
  sans: 'Inter_400Regular',
  sansMedium: 'Inter_500Medium',
  sansSemiBold: 'Inter_600SemiBold',
  arabic: 'Amiri_400Regular',
  arabicBold: 'Amiri_700Bold',
  urdu: 'NotoNastaliqUrdu_400Regular',
  urduSemiBold: 'NotoNastaliqUrdu_600SemiBold',
} as const;
export type FontFamilyName = (typeof FONT)[keyof typeof FONT];

/** The role-based families the UI uses, switched by language. */
export interface FontFamilies {
  /** Headings: Fraunces in English, Nastaliq in Urdu (Fraunces has no Urdu glyphs). */
  heading: string;
  headingStrong: string;
  /** UI text: Inter in English, Nastaliq in Urdu. */
  body: string;
  bodyMedium: string;
  bodyStrong: string;
  /** Arabic ayat and duas, always Amiri. */
  arabic: string;
  /** Urdu text inside an English UI (content pack translations), always Nastaliq. */
  urdu: string;
  /** Numerals and times: always Inter so digits line up in both languages. */
  numeric: string;
  numericStrong: string;
}

/** Font families for the current UI language. */
export function fontFamiliesFor(language: AppLanguage): FontFamilies {
  const ur = language === 'ur';
  return {
    heading: ur ? FONT.urduSemiBold : FONT.serifSemiBold,
    headingStrong: ur ? FONT.urduSemiBold : FONT.serifSemiBold,
    body: ur ? FONT.urdu : FONT.sans,
    bodyMedium: ur ? FONT.urdu : FONT.sansMedium,
    bodyStrong: ur ? FONT.urduSemiBold : FONT.sansSemiBold,
    arabic: FONT.arabic,
    urdu: FONT.urdu,
    numeric: FONT.sans,
    numericStrong: FONT.sansSemiBold,
  };
}

export type TextVariant =
  | 'display'
  | 'title'
  | 'heading'
  | 'subheading'
  | 'body'
  | 'bodyStrong'
  | 'callout'
  | 'label'
  | 'caption'
  | 'overline'
  | 'numeric'
  | 'arabic'
  | 'urdu';

export interface TextStyleToken {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing?: number;
  /** Writing direction for script-specific variants. */
  writingDirection?: 'ltr' | 'rtl';
}

/** Base sizes (English). Urdu Nastaliq gets a size bump and much taller lines. */
const BASE: Record<Exclude<TextVariant, 'arabic' | 'urdu'>, { size: number; line: number; tracking?: number; role: keyof FontFamilies }> = {
  display: { size: 34, line: 1.15, tracking: -0.4, role: 'heading' },
  title: { size: 26, line: 1.2, tracking: -0.2, role: 'heading' },
  heading: { size: 20, line: 1.3, role: 'heading' },
  subheading: { size: 17, line: 1.35, role: 'bodyStrong' },
  body: { size: 16, line: 1.5, role: 'body' },
  bodyStrong: { size: 16, line: 1.5, role: 'bodyStrong' },
  callout: { size: 15, line: 1.45, role: 'bodyMedium' },
  label: { size: 14, line: 1.35, role: 'bodyMedium' },
  caption: { size: 12.5, line: 1.4, role: 'body' },
  overline: { size: 11.5, line: 1.3, tracking: 1.1, role: 'bodyStrong' },
  numeric: { size: 16, line: 1.3, role: 'numeric' },
};

/** Nastaliq needs about twice the line height of Latin text to avoid clipping. */
export const NASTALIQ_LINE_HEIGHT = 2.0;
/** Nastaliq reads small at Latin sizes; bump it slightly. */
export const NASTALIQ_SIZE_BOOST = 1.08;
/** Amiri's diacritics need generous leading. */
export const ARABIC_LINE_HEIGHT = 1.9;

/**
 * Builds the full text scale for a language. Numerals stay Inter; Urdu UI text
 * switches to Noto Nastaliq Urdu with taller lines. `arabic` and `urdu`
 * variants are fixed scripts used for content-pack text in either UI language.
 */
export function typographyFor(language: AppLanguage): Record<TextVariant, TextStyleToken> {
  const families = fontFamiliesFor(language);
  const ur = language === 'ur';
  const out = {} as Record<TextVariant, TextStyleToken>;
  for (const [variant, spec] of Object.entries(BASE) as [keyof typeof BASE, (typeof BASE)[keyof typeof BASE]][]) {
    const nastaliq = ur && spec.role !== 'numeric' && spec.role !== 'numericStrong';
    const size = round(nastaliq ? spec.size * NASTALIQ_SIZE_BOOST : spec.size);
    out[variant] = {
      fontFamily: families[spec.role],
      fontSize: size,
      lineHeight: Math.round(size * (nastaliq ? NASTALIQ_LINE_HEIGHT : spec.line)),
      ...(spec.tracking && !nastaliq ? { letterSpacing: spec.tracking } : {}),
    };
  }
  out.arabic = {
    fontFamily: families.arabic,
    fontSize: 24,
    lineHeight: Math.round(24 * ARABIC_LINE_HEIGHT),
    writingDirection: 'rtl',
  };
  out.urdu = {
    fontFamily: families.urdu,
    fontSize: 18,
    lineHeight: Math.round(18 * NASTALIQ_LINE_HEIGHT),
    writingDirection: 'rtl',
  };
  return out;
}

function round(n: number): number {
  return Math.round(n * 2) / 2;
}

/**
 * Upper bound for system font scaling. Large text stays readable without
 * breaking chips and headers; body text may scale further than headings.
 */
export function maxFontScaleFor(variant: TextVariant): number {
  switch (variant) {
    case 'display':
    case 'title':
      return 1.4;
    case 'heading':
    case 'subheading':
      return 1.6;
    case 'arabic':
    case 'urdu':
      return 1.8;
    default:
      return 2.0;
  }
}
