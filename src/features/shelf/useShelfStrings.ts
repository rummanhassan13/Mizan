import { useCallback } from 'react';
import { useLanguage } from '../../i18n';
import { shelfString, type ShelfStringKey } from './strings';

/** `ss(key, values?)`: a shelf/review feature string in the current i18n language. */
export function useShelfStrings() {
  const lang = useLanguage();
  return useCallback(
    (key: ShelfStringKey, values?: Record<string, string | number>) => shelfString(key, lang, values),
    [lang],
  );
}
