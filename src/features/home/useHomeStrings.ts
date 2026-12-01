import { useCallback } from 'react';
import { useLanguage } from '../../i18n';
import { homeString, type HomeStringKey } from './strings';

/** `hs(key, values?)`: a feature string in the current i18n language. */
export function useHomeStrings() {
  const lang = useLanguage();
  return useCallback(
    (key: HomeStringKey, values?: Record<string, string | number>) => homeString(key, lang, values),
    [lang],
  );
}
