import { countryName, type LocationLanguage } from '../../location/countries';
import { defaultSettingsForCountry, type CalcMethod, type PrayerSettings } from '../../prayer/times';

export interface LocationSettingsLike {
  lat: number | null;
  lng: number | null;
  city: string | null;
  countryCode: string | null;
}

/** "Karachi, Pakistan", the coordinates when there is no city, or null when unset. */
export function placeSummary(s: LocationSettingsLike, language: LocationLanguage): string | null {
  const parts = [s.city, s.countryCode ? countryName(s.countryCode, language) : null].filter((x): x is string => !!x);
  if (parts.length) return parts.join(language === 'ur' ? '، ' : ', ');
  if (s.lat != null && s.lng != null) return `${s.lat.toFixed(2)}, ${s.lng.toFixed(2)}`;
  return null;
}

export interface MethodSettingsLike {
  calcMethod: CalcMethod;
  asrMethod: PrayerSettings['asr'];
  highLatRule: PrayerSettings['highLatitudeRule'];
}

/**
 * When the user moves to another country, the usual method there (e.g.
 * Karachi and Hanafi Asr for Pakistan) if it differs from what they use now.
 * Null when the country didn't change or nothing would change. Always offered,
 * never applied silently: the method is the user's choice.
 */
export function methodSuggestion(
  current: MethodSettingsLike,
  previousCountry: string | null,
  nextCountry: string | null,
): PrayerSettings | null {
  if (!nextCountry || (previousCountry ?? '').toUpperCase() === nextCountry.toUpperCase()) return null;
  const d = defaultSettingsForCountry(nextCountry);
  if (d.method === current.calcMethod && d.asr === current.asrMethod) return null;
  return d;
}
