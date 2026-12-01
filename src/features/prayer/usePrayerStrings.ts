import { useCallback } from 'react';
import { useLanguage } from '../../i18n';
import { prayerString, type PrayerStringKey } from './strings';

/** `ps(key, values?)`: a prayer-tab feature string in the current i18n language. */
export function usePrayerStrings() {
  const lang = useLanguage();
  return useCallback(
    (key: PrayerStringKey, values?: Record<string, string | number>) => prayerString(key, lang, values),
    [lang],
  );
}
