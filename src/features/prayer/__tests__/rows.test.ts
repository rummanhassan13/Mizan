import type { Log } from '../../../engine/types';
import { todaysPrayers, type TodayPrayers } from '../../../prayer/today';
import type { PrayerSettings } from '../../../prayer/times';
import {
  canUndoLastPrayer,
  isFriday,
  nextTickDelay,
  placeText,
  prayerRows,
  prayersToMark,
  signedMinutes,
} from '../rows';
import { joinNames, markThroughLabel, PRAYER_STRINGS, prayerString } from '../strings';

const KARACHI = { latitude: 24.8607, longitude: 67.0011 };
const SETTINGS: PrayerSettings = { method: 'Karachi', asr: 'hanafi', highLatitudeRule: 'recommended', adjustments: {} };
const DATE = '2026-12-01'; // a Tuesday

/** Today's prayers in Karachi at a local clock time (Jest runs in UTC; times are relative). */
function dayAt(units: number, hour: number, date = DATE): TodayPrayers {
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

const opts = { hasSalah: true, canUndoLast: true, adjustments: {}, date: DATE };

describe('prayerRows', () => {
  test('in Asr with nothing logged: Fajr is the one-tap log, later prayers ask first, future ones wait', () => {
    const rows = prayerRows(dayAt(0, 3), opts);
    expect(rows.map((r) => r.name)).toEqual(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);
    expect(rows.map((r) => r.action)).toEqual(['log', 'logThrough', 'logThrough', 'none', 'none']);
    expect(rows.map((r) => r.unitsToLog)).toEqual([1, 2, 3, 0, 0]);
    expect(rows[2].state).toBe('current');
    expect(rows[3].isNext).toBe(true);
  });

  test('logged prayers fill in order; only the last can be undone', () => {
    const rows = prayerRows(dayAt(2, 3), opts);
    expect(rows.map((r) => r.logged)).toEqual([true, true, false, false, false]);
    expect(rows.map((r) => r.action)).toEqual(['none', 'undo', 'log', 'none', 'none']);
  });

  test('no undo when the newest log is not a prayer', () => {
    const rows = prayerRows(dayAt(2, 3), { ...opts, canUndoLast: false });
    expect(rows[1].action).toBe('none');
  });

  test('without a salah habit, rows only show times', () => {
    const rows = prayerRows(dayAt(0, 5), { ...opts, hasSalah: false });
    expect(rows.every((r) => r.action === 'none')).toBe(true);
  });

  test('all five logged after Isha: nothing to log, Isha can be undone', () => {
    const rows = prayerRows(dayAt(5, 5), opts);
    expect(rows.every((r) => r.logged)).toBe(true);
    expect(rows[4].action).toBe('undo');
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

  test('prayersToMark lists the unlogged prayers up to the target', () => {
    const rows = prayerRows(dayAt(1, 3), opts);
    expect(prayersToMark(rows, 'asr')).toEqual(['dhuhr', 'asr']);
    expect(prayersToMark(rows, 'fajr')).toEqual([]);
  });
});

describe('canUndoLastPrayer', () => {
  const log = (id: string, type: Log['type'], at: string, extra: Partial<Log> = {}): Log => ({
    id,
    habitId: 'salah',
    localDate: DATE,
    type,
    count: 1,
    createdAt: at,
    ...extra,
  });

  test('true when the newest live log today is a done log', () => {
    expect(canUndoLastPrayer([log('a', 'done', '1'), log('b', 'done', '2')], 'salah', DATE)).toBe(true);
  });
  test('false when the newest is an intention, or nothing is logged', () => {
    expect(canUndoLastPrayer([log('a', 'done', '1'), log('b', 'intended', '2')], 'salah', DATE)).toBe(false);
    expect(canUndoLastPrayer([], 'salah', DATE)).toBe(false);
  });
  test('ignores undone logs, other habits and other days', () => {
    const logs = [
      log('a', 'done', '1'),
      log('b', 'intended', '2', { undoneAt: '3' }),
      log('c', 'intended', '4', { habitId: 'other' }),
      log('d', 'intended', '5', { localDate: '2026-11-30' }),
    ];
    expect(canUndoLastPrayer(logs, 'salah', DATE)).toBe(true);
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

  test('joins names and pluralises', () => {
    expect(joinNames(['Fajr'], 'en')).toBe('Fajr');
    expect(joinNames(['Fajr', 'Dhuhr'], 'en')).toBe('Fajr and Dhuhr');
    expect(joinNames(['Fajr', 'Dhuhr', 'Asr'], 'en')).toBe('Fajr, Dhuhr and Asr');
    expect(joinNames([], 'en')).toBe('');
    expect(markThroughLabel(1, 'en')).toBe('Mark 1 prayer');
    expect(markThroughLabel(3, 'en')).toBe('Mark 3 prayers');
    expect(prayerString('inOrderTitle', 'en', { prayer: 'Asr' })).toBe('Mark Asr?');
  });

  test('copy stays gentle', () => {
    const all = Object.values(PRAYER_STRINGS.en).join(' ').toLowerCase();
    for (const w of ['punish', 'hasanat', 'accepted', 'missed prayer', 'qada', 'sin', 'warning']) {
      expect(all).not.toMatch(new RegExp(`\\b${w}\\b`));
    }
  });
});
