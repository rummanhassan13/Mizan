import {
  CalculationMethod,
  Coordinates,
  HighLatitudeRule,
  Madhab,
  PrayerTimes,
} from 'adhan';
import { addDays } from '../engine/dates';
import type { LocalDate, SalahPrayer } from '../engine/types';

/**
 * Prayer times, calculated on the phone with adhan-js. No network needed.
 * The method in use is always shown to the user; every choice here is theirs.
 */

export type CalcMethod = keyof typeof CalculationMethod;
/** Same union as the engine's `SalahPrayer` (a log's `prayer` field). */
export type PrayerName = SalahPrayer;
export const PRAYERS: readonly PrayerName[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

export interface PrayerSettings {
  method: CalcMethod;
  asr: 'standard' | 'hanafi';
  highLatitudeRule: 'recommended' | 'middleofthenight' | 'seventhofthenight' | 'twilightangle';
  /** Per-prayer minute adjustments to match the local masjid. */
  adjustments?: Partial<Record<PrayerName, number>>;
}

export interface Location {
  latitude: number;
  longitude: number;
}

export type DayTimes = Record<PrayerName | 'sunrise', Date>;

export function prayerTimesFor(location: Location, date: LocalDate, s: PrayerSettings): DayTimes {
  const coords = new Coordinates(location.latitude, location.longitude);
  const params = CalculationMethod[s.method]();
  params.madhab = s.asr === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  params.highLatitudeRule =
    s.highLatitudeRule === 'recommended'
      ? HighLatitudeRule.recommended(coords)
      : s.highLatitudeRule;
  for (const p of PRAYERS) params.adjustments[p] = s.adjustments?.[p] ?? 0;

  // adhan reads the calendar day from the Date's local fields.
  const [y, m, d] = date.split('-').map(Number);
  const t = new PrayerTimes(coords, new Date(y, m - 1, d), params);
  return {
    fajr: t.fajr,
    sunrise: t.sunrise,
    dhuhr: t.dhuhr,
    asr: t.asr,
    maghrib: t.maghrib,
    isha: t.isha,
  };
}

/** The next of the five prayers after `now`, rolling over to tomorrow's Fajr. */
export function nextPrayer(
  location: Location,
  today: LocalDate,
  now: Date,
  s: PrayerSettings,
): { name: PrayerName; time: Date } {
  const times = prayerTimesFor(location, today, s);
  for (const name of PRAYERS) {
    if (times[name].getTime() > now.getTime()) return { name, time: times[name] };
  }
  return { name: 'fajr', time: prayerTimesFor(location, addDays(today, 1), s).fajr };
}

/**
 * Default calculation method by ISO country code. Users can always change it;
 * these are starting points, not rulings.
 */
const METHOD_BY_COUNTRY: Record<string, CalcMethod> = {
  PK: 'Karachi',
  IN: 'Karachi',
  BD: 'Karachi',
  AF: 'Karachi',
  SA: 'UmmAlQura',
  AE: 'Dubai',
  KW: 'Kuwait',
  QA: 'Qatar',
  EG: 'Egyptian',
  TR: 'Turkey',
  IR: 'Tehran',
  SG: 'Singapore',
  MY: 'Singapore',
  ID: 'Singapore',
  US: 'NorthAmerica',
  CA: 'NorthAmerica',
  GB: 'MoonsightingCommittee',
};

/** Countries where the Hanafi Asr is the common default. */
const HANAFI_COUNTRIES = new Set(['PK', 'IN', 'BD', 'AF', 'TR']);

export function defaultSettingsForCountry(countryCode: string | null | undefined): PrayerSettings {
  const cc = (countryCode ?? '').toUpperCase();
  return {
    method: METHOD_BY_COUNTRY[cc] ?? 'MuslimWorldLeague',
    asr: HANAFI_COUNTRIES.has(cc) ? 'hanafi' : 'standard',
    highLatitudeRule: 'recommended',
  };
}
