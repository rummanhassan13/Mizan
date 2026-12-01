import type { en } from './resources/en';

/**
 * Types `t()` keys against the English resources, so a typo in a key is a
 * compile error. Dynamic keys (preset or category keys) go through the
 * helpers in ./labels.ts instead of template strings.
 */
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: typeof en };
  }
}

export {};
