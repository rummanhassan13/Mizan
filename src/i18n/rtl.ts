/**
 * Pure right-to-left helpers. React Native fixes the layout direction at
 * startup (`I18nManager.forceRTL` only takes effect after a reload), so the
 * app needs to know when a language change requires a restart.
 */

export type AppLanguage = 'en' | 'ur';

export const LANGUAGES: readonly AppLanguage[] = ['en', 'ur'];

/** Urdu is written right to left; English left to right. */
export function isRTLLanguage(language: AppLanguage): boolean {
  return language === 'ur';
}

/**
 * True when the running layout direction doesn't match the language, so the
 * UI should ask the user to restart the app to flip the layout.
 */
export function needsRestartForLanguage(currentLayoutIsRTL: boolean, language: AppLanguage): boolean {
  return currentLayoutIsRTL !== isRTLLanguage(language);
}

/** Narrows any stored or device language code to a supported app language. */
export function normaliseLanguage(code: string | null | undefined): AppLanguage {
  const base = (code ?? '').toLowerCase().split(/[-_]/)[0];
  return base === 'ur' ? 'ur' : 'en';
}

/**
 * Mirrors a horizontal direction for RTL layouts. Use for things like the
 * back chevron, where the meaning ("go back") flips with reading direction.
 */
export function directional<T>(isRTL: boolean, ltr: T, rtl: T): T {
  return isRTL ? rtl : ltr;
}
