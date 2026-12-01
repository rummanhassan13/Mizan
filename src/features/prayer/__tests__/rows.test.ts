import { todaysPrayers, type PrayerLogs, type TodayPrayers } from '../../../prayer/today';
import type { PrayerSettings } from '../../../prayer/times';
import { isFriday, nextTickDelay, placeText, prayerRows, signedMinutes } from '../rows';
import { PRAYER_STRINGS, prayerString } from '../strings';

const KARACHI = { latitude: 24.8607, longitude: 67.0011 };
const SETTINGS: PrayerSettings = { method: 'Karachi', asr: 'hanafi', highLatitudeRule: 'recommended', adjustments: {} };
const DATE = '2026-12-01'; // a Tuesday

/** Today's prayers in Karachi at a local clock time (Jest runs in UTC; times are relative). */
function dayAt(units: number | PrayerLogs, hour: number, date = DATE): TodayPrayers {
  const base = todaysPrayers(KARACHI, date, SETTINGS, units, new Date(2026, 11, 1, 0, 0));
  // Place "now" between prayers by picking times relative to the computed schedule.
  const [fajr, dhuhr, asr, maghrib, isha] = base.prayers.map((p) => p.time.getTime());
  const points: Record<number, number> = {
    0: fajr - 60_000, // before Fajr
    1: fajr + 60_000, // in Fajr
    2: dhuhr + 60_000,
    3: asr + 60_000,
    4: maghrib + 60_000,
    5: isha + 60_000,
  };
  return todaysPrayers(KARACHI, date, SETTINGS, units, new Date(points[hour]));
}

const opts = { hasSalah: true, adjustments: {}, date: DATE };
const none: PrayerLogs = { fajr: null, dhuhr: null, asr: null, maghrib: null, isha: null };

describe('prayerRows', () => {
  test('in Asr with nothing logged: every prayer that has begun logs itself, future ones wait', () => {
    const rows = prayerRows(dayAt(none, 3), opts);
    expect(rows.map((r) => r.name)).toEqual(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);
    expect(rows.map((r) => r.action)).toEqual(['log', 'log', 'log', 'none', 'none']);
    expect(rows[2].state).toBe('current');
    expect(rows[3].isNext).toBe(true);
  });

  test('logged state is per prayer, and any prayed one can be undone', () => {
    const rows = prayerRows(dayAt({ ...none, asr: 'l1', fajr: 'l2' }, 3), opts);
    expect(rows.map((r) => r.logged)).toEqual([true, false, true, false, false]);
    expect(rows.map((r) => r.action)).toEqual(['undo', 'log', 'undo', 'none', 'none']);
  });

  test('a unit count still reads as prayers in order (older callers)', () => {
    const rows = prayerRows(dayAt(2, 3), opts);
    expect(rows.map((r) => r.logged)).toEqual([true, true, false, false, false]);
    expect(dayAt(2, 3).loggedCount).toBe(2);
  });

  test('without a salah habit, rows only show times', () => {
    const rows = prayerRows(dayAt(0, 5), { ...opts, hasSalah: false });
    expect(rows.every((r) => r.action === 'none')).toBe(true);
  });

  test('all five logged after Isha: nothing to log, Isha can be undone', () => {
    const rows = prayerRows(dayAt(5, 5), opts);
    expect(rows.every((r) => r.logged)).toBe(true);
    expect(rows.every((r) => r.action === 'undo')).toBe(true);
    expect(rows.some((r) => r.isNext)).toBe(false);
  });

  test('before Fajr nothing can be logged yet', () => {
    const rows = prayerRows(dayAt(0, 0), opts);
    expect(rows.every((r) => r.action === 'none')).toBe(true);
    expect(rows[0].isNext).toBe(true);
  });

  test('carries masjid adjustments and marks Jumuah on Fridays', () => {
    const rows = prayerRows(dayAt(0, 3), { ...opts, adjustments: { dhuhr: 3, isha: -2 } });
    expect(rows.map((r) => r.adjustment)).toEqual([0, 3, 0, 0, -2]);
    expect(rows.some((r) => r.jumuah)).toBe(false);
    const friday = prayerRows(dayAt(0, 3, '2026-12-04'), { ...opts, date: '2026-12-04' });
    expect(friday.find((r) => r.name === 'dhuhr')?.jumuah).toBe(true);
  });
});

describe('helpers', () => {
  test('isFriday', () => {
    expect(isFriday('2026-12-04')).toBe(true);
    expect(isFriday('2026-12-01')).toBe(false);
  });

  test('signedMinutes', () => {
    expect(signedMinutes(5)).toBe('+5');
    expect(signedMinutes(-3)).toBe('−3');
    expect(signedMinutes(0)).toBe('0');
  });

  test('placeText: city with country, city alone, coordinates, or nothing', () => {
    expect(placeText({ city: 'Karachi' }, 'Pakistan')).toBe('Karachi, Pakistan');
    expect(placeText({ city: 'Karachi, Pakistan' }, 'Pakistan')).toBe('Karachi, Pakistan');
    expect(placeText({ city: 'Karachi' }, null)).toBe('Karachi');
    expect(placeText({ city: null, lat: 24.8607, lng: 67.0011 }, null)).toBe('24.86°, 67.00°');
    expect(placeText({ city: '  ', lat: null, lng: null }, 'Pakistan')).toBeNull();
  });

  test('nextTickDelay follows the label granularity', () => {
    expect(nextTickDelay(0)).toBe(1000);
    expect(nextTickDelay(45_500)).toBe(500);
    expect(nextTickDelay(45_000)).toBe(1000);
    expect(nextTickDelay(3 * 60_000 + 10_000)).toBe(10_020);
    expect(nextTickDelay(3 * 60_000)).toBe(60_020);
  });
});

describe('strings', () => {
  test('Urdu has every key with the same placeholders', () => {
    const keys = Object.keys(PRAYER_STRINGS.en).sort();
    expect(Object.keys(PRAYER_STRINGS.ur).sort()).toEqual(keys);
    const ph = (s: string) => (s.match(/\{\{\w+\}\}/g) ?? []).sort();
    for (const k of keys as (keyof typeof PRAYER_STRINGS.en)[]) {
      expect(ph(PRAYER_STRINGS.ur[k])).toEqual(ph(PRAYER_STRINGS.en[k]));
    }
  });

  test('fills placeholders', () => {
    expect(prayerString('rowA11yLogged', 'en', { prayer: 'Asr', time: '3:10 pm' })).toBe('Asr, 3:10 pm, prayed');
  });

  test('copy stays gentle', () => {
    const all = Object.values(PRAYER_STRINGS.en).join(' ').toLowerCase();
    for (const w of ['punish', 'hasanat', 'accepted', 'missed prayer', 'qada', 'sin', 'warning']) {
      expect(all).not.toMatch(new RegExp(`\\b${w}\\b`));
    }
  });
});
