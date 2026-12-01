import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AccessibilityInfo, I18nManager, useColorScheme } from 'react-native';
import { fontFamiliesFor, typographyFor, type AppLanguage, type FontFamilies, type TextStyleToken, type TextVariant } from './fonts';
import {
  colorsFor,
  motion,
  radii,
  resolveScheme,
  spacing,
  type ColorScheme,
  type ThemeColors,
  type ThemePreference,
} from './tokens';

export interface Theme {
  scheme: ColorScheme;
  isDark: boolean;
  colors: ThemeColors;
  spacing: typeof spacing;
  radii: typeof radii;
  motion: typeof motion;
  /** Text scale for the current language (Nastaliq in Urdu). */
  type: Record<TextVariant, TextStyleToken>;
  fonts: FontFamilies;
  language: AppLanguage;
  /** Layout is actually right-to-left right now (I18nManager). */
  isRTL: boolean;
  /** Direction of UI text for the chosen language, even before an RTL restart. */
  textDirection: 'ltr' | 'rtl';
  /** User setting OR the system "remove animations" switch. */
  reducedMotion: boolean;
  /** User's haptics setting; components skip haptic taps when false. */
  haptics: boolean;
}

/** Builds a theme object without React; used by the provider and by tests. */
export function createTheme(args: {
  scheme: ColorScheme;
  language: AppLanguage;
  isRTL?: boolean;
  reducedMotion?: boolean;
  haptics?: boolean;
}): Theme {
  return {
    scheme: args.scheme,
    isDark: args.scheme === 'dark',
    colors: colorsFor(args.scheme),
    spacing,
    radii,
    motion,
    type: typographyFor(args.language),
    fonts: fontFamiliesFor(args.language),
    language: args.language,
    isRTL: args.isRTL ?? false,
    textDirection: args.language === 'ur' ? 'rtl' : 'ltr',
    reducedMotion: args.reducedMotion ?? false,
    haptics: args.haptics ?? true,
  };
}

const ThemeContext = createContext<Theme | null>(null);

export interface ThemeProviderProps {
  /** The `theme` setting: follow the phone, or force light/dark. */
  preference?: ThemePreference;
  language?: AppLanguage;
  /** The app's own reduced-motion setting; the system setting is honoured too. */
  reducedMotion?: boolean;
  haptics?: boolean;
  children: ReactNode;
}

/**
 * Supplies the theme to the tree. Pass the user's settings as props; the
 * provider adds the system colour scheme and the system reduce-motion flag.
 */
export function ThemeProvider({
  preference = 'system',
  language = 'en',
  reducedMotion = false,
  haptics = true,
  children,
}: ThemeProviderProps) {
  const system = useColorScheme();
  const systemReduced = useSystemReducedMotion();
  const scheme = resolveScheme(preference, system);
  const theme = useMemo(
    () =>
      createTheme({
        scheme,
        language,
        isRTL: I18nManager.isRTL,
        reducedMotion: reducedMotion || systemReduced,
        haptics,
      }),
    [scheme, language, reducedMotion, systemReduced, haptics],
  );
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

const FALLBACK = createTheme({ scheme: 'light', language: 'en' });

/**
 * The current theme. Outside a provider it returns the light English theme,
 * so isolated components (tests, storybook-like previews) still render.
 */
export function useTheme(): Theme {
  return useContext(ThemeContext) ?? FALLBACK;
}

/** Tracks the system "reduce motion" accessibility setting. */
export function useSystemReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        if (alive) setReduced(v);
      })
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduced;
}
