import type { Log } from '../../engine/types';
import { countdownTo, formatCountdown, formatPrayerTime } from '../format';
import {
  asrOptions,
  highLatitudeLabel,
  highLatitudeOptions,
  methodDetail,
  methodInfo,
  methodName,
  methodOptions,
  methodSummary,
  prayerName,
} from '../methods';
import { prayerTimesFor, type PrayerSettings } from '../times';
import {
  findSalahHabit,
  isPrayerLogged,
  locationFrom,
  loggedPrayerCount,
  nextPrayerCountdown,
  nextUnloggedPrayer,
  prayerSettingsFrom,
  salahUnitsOn,
  todaysPrayers,
} from '../today';

const karachi = { latitude: 24.86, longitude: 67.01 };
const settings: PrayerSettings = { method: 'Karachi', asr: 'hanafi', highLatitudeRule: 'recommended' };
const DATE = '2026-12-01';
const t = prayerTimesFor(karachi, DATE, settings);
const plus = (d: Date, min: number) => new Date(d.getTime() + min * 60_000);

describe('method labels', () => {
  it('names methods for the UI', () => {
    expect(methodName('Karachi')).toBe('University of Islamic Sciences, Karachi');
    expect(methodName('NorthAmerica')).toContain('ISNA');
    expect(methodName('Karachi', 'ur')).toBe('جامعہ علوم اسلامیہ، کراچی');
  });

  it('derives the angles from adhan', () => {
    expect(methodDetail('Karachi')).toBe('Fajr 18°, Isha 18°');
    expect(methodDetail('UmmAlQura')).toBe('Fajr 18.5°, Isha 90 min after Maghrib');
    expect(methodInfo('NorthAmerica').detail).toBe('Fajr 15°, Isha 15°');
  });

  it('lists every picker method once, without the 0° custom method', () => {
    const keys = methodOptions().map((m) => m.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).not.toContain('Other');
    expect(keys).toContain('Karachi');
    expect(keys).toHaveLength(12);
    expect(methodOptions('ur').every((m) => m.name.length > 0)).toBe(true);
  });

  it('labels Asr and high-latitude rules', () => {
    expect(asrOptions().map((o) => o.key)).toEqual(['standard', 'hanafi']);
    expect(highLatitudeOptions().map((o) => o.key)).toEqual([
      'recommended',
      'middleofthenight',
      'seventhofthenight',
      'twilightangle',
    ]);
    expect(highLatitudeLabel('middleofthenight')).toBe('Middle of the night');
    expect(highLatitudeLabel('recommended', 'ur')).toBe('خودکار');
    expect(methodSummary(settings)).toBe('University of Islamic Sciences, Karachi · Hanafi Asr');
  });

  it("names prayers, with Jumu'ah on Fridays", () => {
    expect(prayerName('asr')).toBe('Asr');
    expect(prayerName('dhuhr', 'en', { friday: true })).toBe("Jumu'ah");
    expect(prayerName('isha', 'ur')).toBe('عشاء');
  });
});

describe('formatting', () => {
  it('formats prayer times in 12- and 24-hour clocks', () => {
    expect(formatPrayerTime(new Date(2026, 11, 1, 5, 7))).toBe('5:07 AM');
    expect(formatPrayerTime(new Date(2026, 11, 1, 12, 30))).toBe('12:30 PM');
    expect(formatPrayerTime(new Date(2026, 11, 1, 0, 5))).toBe('12:05 AM');
    expect(formatPrayerTime(new Date(2026, 11, 1, 17, 42), { hour12: false })).toBe('17:42');
  });

  it('counts down in parts and short labels', () => {
    const now = new Date(2026, 11, 1, 10, 0, 0);
    expect(countdownTo(new Date(2026, 11, 1, 12, 14, 30), now)).toEqual({
      totalMs: (2 * 3600 + 14 * 60 + 30) * 1000,
      hours: 2,
      minutes: 14,
      seconds: 30,
    });
    expect(countdownTo(new Date(2026, 11, 1, 9, 0), now).totalMs).toBe(0);
    expect(formatCountdown((2 * 60 + 14) * 60_000)).toBe('2h 14m');
    expect(formatCountdown(3 * 3600_000)).toBe('3h');
    expect(formatCountdown(14 * 60_000 + 59_000)).toBe('14m');
    expect(formatCountdown(45_000)).toBe('45s');
    expect(formatCountdown((2 * 60 + 14) * 60_000, 'ur')).toBe('2 گھنٹے 14 منٹ');
    expect(formatCountdown(-5)).toBe('0s');
  });
});

describe("today's prayers", () => {
  it('marks prayers logged in order from the unit count', () => {
    expect(loggedPrayerCount(-1)).toBe(0);
    expect(loggedPrayerCount(7)).toBe(5);
    expect(isPrayerLogged('fajr', 1)).toBe(true);
    expect(isPrayerLogged('dhuhr', 1)).toBe(false);
    expect(nextUnloggedPrayer(2)).toBe('asr');
    expect(nextUnloggedPrayer(5)).toBeNull();
  });

  it('shows state, logged and next prayer during the day', () => {
    const now = plus(t.asr, 10);
    const today = todaysPrayers(karachi, DATE, settings, 2, now);
    expect(today.prayers.map((p) => p.state)).toEqual(['past', 'past', 'current', 'upcoming', 'upcoming']);
    expect(today.prayers.map((p) => p.logged)).toEqual([true, true, false, false, false]);
    expect(today.prayers.find((p) => p.isNext)?.name).toBe('maghrib');
    expect(today.next).toMatchObject({ name: 'maghrib', tomorrow: false });
    expect(today.loggedCount).toBe(2);
  });

  it('ends Fajr at sunrise and rolls the next prayer over after Isha', () => {
    expect(todaysPrayers(karachi, DATE, settings, 0, plus(t.sunrise, 5)).prayers[0].state).toBe('past');
    expect(todaysPrayers(karachi, DATE, settings, 0, plus(t.fajr, 5)).prayers[0].state).toBe('current');
    const late = todaysPrayers(karachi, DATE, settings, 5, plus(t.isha, 30));
    expect(late.prayers[4].state).toBe('current');
    expect(late.next.name).toBe('fajr');
    expect(late.next.tomorrow).toBe(true);
    expect(late.prayers.some((p) => p.isNext)).toBe(false);
  });

  it('gives a countdown label to the next prayer', () => {
    const now = plus(t.dhuhr, -75);
    const c = nextPrayerCountdown(karachi, DATE, now, settings);
    expect(c.name).toBe('dhuhr');
    expect(c.label).toBe('1h 15m');
    expect(nextPrayerCountdown(karachi, DATE, now, settings, 'ur').label).toBe('1 گھنٹے 15 منٹ');
  });

  it('reads salah units from logs, ignoring undone ones', () => {
    const log = (id: string, extra: Partial<Log> = {}): Log => ({
      id,
      habitId: 'salah',
      localDate: DATE,
      type: 'done',
      count: 1,
      createdAt: `${DATE}T0${id}:00:00.000Z`,
      ...extra,
    });
    const logs = [log('1'), log('2'), log('3', { undoneAt: 'x' }), log('4', { localDate: '2026-11-30' })];
    expect(salahUnitsOn(logs, 'salah', DATE)).toBe(2);
    expect(salahUnitsOn(logs, 'other', DATE)).toBe(0);
  });

  it('finds the salah habit and maps stored settings', () => {
    expect(findSalahHabit([{ presetKey: 'quran' }, { presetKey: 'salah', archivedOn: null }])).toEqual({
      presetKey: 'salah',
      archivedOn: null,
    });
    expect(findSalahHabit([{ presetKey: 'salah', archivedOn: '2026-01-01' }])).toBeNull();
    expect(
      prayerSettingsFrom({
        calcMethod: 'Karachi',
        asrMethod: 'hanafi',
        highLatRule: 'recommended',
        prayerAdjustments: { fajr: 0, dhuhr: 2, asr: 0, maghrib: 0, isha: 0 },
      }),
    ).toEqual({ ...settings, adjustments: { fajr: 0, dhuhr: 2, asr: 0, maghrib: 0, isha: 0 } });
    expect(locationFrom({ lat: null, lng: 3 })).toBeNull();
    expect(locationFrom({ lat: 24.86, lng: 67.01 })).toEqual(karachi);
  });
});
