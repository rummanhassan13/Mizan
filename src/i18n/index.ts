import './types';
import { reloadAppAsync } from 'expo';
import i18next from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';
import { DevSettings, I18nManager } from 'react-native';
import { en } from './resources/en';
import { ur } from './resources/ur';
import { isRTLLanguage, needsRestartForLanguage, type AppLanguage } from './rtl';

export * from './rtl';
export * from './labels';
export { en, ur };
export type { TranslationShape } from './resources/en';
export { useTranslation };
export { default as i18n } from 'i18next';

export interface LanguageChangeResult {
  language: AppLanguage;
  /** The layout direction can only flip after a reload: ask the user to restart. */
  needsRestart: boolean;
}

/**
 * Sets I18nManager so the *next* launch uses the right layout direction.
 * Urdu forces RTL; English forbids it, even on an Urdu-locale phone.
 */
export function applyLayoutDirection(language: AppLanguage): void {
  const rtl = isRTLLanguage(language);
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
}

/** Whether the running layout already matches `language`. */
export function layoutNeedsRestart(language: AppLanguage): boolean {
  return needsRestartForLanguage(I18nManager.isRTL, language);
}

/** Current layout direction of the running app. */
export function isLayoutRTL(): boolean {
  return I18nManager.isRTL;
}

/**
 * Initialises i18next with the bundled English and Urdu resources and the
 * saved language. Synchronous (resources are bundled), safe to call twice.
 * Call before the first render in the root layout. If `needsRestart` is
 * true on first launch after choosing Urdu, call `restartApp()`.
 */
export function initI18n(language: AppLanguage = 'en'): LanguageChangeResult {
  if (!i18next.isInitialized) {
    void i18next.use(initReactI18next).init({
      resources: { en: { translation: en }, ur: { translation: ur } },
      lng: language,
      fallbackLng: 'en',
      supportedLngs: ['en', 'ur'],
      defaultNS: 'translation',
      interpolation: { escapeValue: false },
      returnNull: false,
      initAsync: false,
      react: { useSuspense: false },
    });
  } else if (i18next.language !== language) {
    void i18next.changeLanguage(language);
  }
  applyLayoutDirection(language);
  return { language, needsRestart: layoutNeedsRestart(language) };
}

/**
 * Switches the UI language now (all `t()` text updates immediately) and
 * prepares the layout direction for the next launch. When `needsRestart` is
 * true, show `common.restart.*` and call `restartApp()` if the user agrees.
 */
export async function changeLanguage(language: AppLanguage): Promise<LanguageChangeResult> {
  if (!i18next.isInitialized) return initI18n(language);
  await i18next.changeLanguage(language);
  applyLayoutDirection(language);
  return { language, needsRestart: layoutNeedsRestart(language) };
}

/**
 * Reloads the JS bundle so a new layout direction takes effect. Uses
 * `reloadAppAsync` from `expo` (works in release builds); falls back to
 * DevSettings in development. Resolves false if neither could reload, in
 * which case ask the user to close and reopen the app.
 */
export async function restartApp(reason = 'Layout direction changed'): Promise<boolean> {
  try {
    await reloadAppAsync(reason);
    return true;
  } catch {
    if (__DEV__) {
      DevSettings.reload(reason);
      return true;
    }
    return false;
  }
}

/** The active UI language, re-rendering the component when it changes. */
export function useLanguage(): AppLanguage {
  const { i18n: instance } = useTranslation();
  return instance.language === 'ur' ? 'ur' : 'en';
}

/** The active UI language (non-reactive; for code outside React). */
export function currentLanguage(): AppLanguage {
  return i18next.language === 'ur' ? 'ur' : 'en';
}
