import { DEFAULT_SETTINGS, mergeSettings } from '../../../db/settings';
import type { Log } from '../../../engine/types';
import { prayerTimesFor } from '../../../prayer/times';
import { locationFrom, prayerSettingsFrom } from '../../../prayer/today';
import { habitId, onboarded } from '../../../store/__tests__/helpers';
import { isSalahHabit, logChipDone, salahChipPrayer } from '../salahChip';

const DATE = '2026-12-01';
const london = mergeSettings(DEFAULT_SETTINGS, { lat: 51.5074, lng: -0.1278 });
const times = prayerTimesFor(locationFrom(london)!, DATE, prayerSettingsFrom(london));
const after = (d: Date, min = 5) => new Date(d.getTime() + min * 60_000);

const log = (id: string, extra: Partial<Log> = {}): Log => ({
  id,
  habitId: 'salah',
  localDate: DATE,
  type: 'done',
  count: 1,
  createdAt: `2026-12-01T0${id.length}:00:00.000Z`,
  ...extra,
});

describe('salahChipPrayer', () => {
  test('logs the first unlogged prayer whose time has begun', () => {
    const d = { logs: [log('a', { prayer: 'fajr' })], settings: london };
    expect(salahChipPrayer(d, 'salah', DATE, after(times.asr))).toBe('dhuhr');
    const both = { logs: [log('a', { prayer: 'fajr' }), log('bb', { prayer: 'dhuhr' })], settings: london };
    expect(salahChipPrayer(both, 'salah', DATE, after(times.asr))).toBe('asr');
  });

  test('skips prayers already logged out of order', () => {
    const d = { logs: [log('a', { prayer: 'asr' })], settings: london };
    expect(salahChipPrayer(d, 'salah', DATE, after(times.asr))).toBe('fajr');
  });

  test('when every begun prayer is logged, the next one in order', () => {
    const d = { logs: [log('a', { prayer: 'fajr' })], settings: london };
    expect(salahChipPrayer(d, 'salah', DATE, after(times.sunrise))).toBe('dhuhr');
    expect(salahChipPrayer({ logs: [], settings: london }, 'salah', DATE, new Date(times.fajr.getTime() - 60_000))).toBe('fajr');
  });

  test('without a location: the next prayer in order, counting older untagged logs', () => {
    const noPlace = { ...london, lat: null, lng: null };
    expect(salahChipPrayer({ logs: [], settings: noPlace }, 'salah', DATE, after(times.isha))).toBe('fajr');
    const old = { logs: [log('a', { count: 2 })], settings: noPlace };
    expect(salahChipPrayer(old, 'salah', DATE, after(times.isha))).toBe('asr');
  });

  test('null once all five are logged; undone logs and other habits do not count', () => {
    const five = { logs: [log('a', { count: 5 })], settings: london };
    expect(salahChipPrayer(five, 'salah', DATE, after(times.isha))).toBeNull();
    const undone = { logs: [log('a', { prayer: 'fajr', undoneAt: 'x' }), log('bb', { habitId: 'other', prayer: 'fajr' })], settings: london };
    expect(salahChipPrayer(undone, 'salah', DATE, after(times.isha))).toBe('fajr');
  });

  test('isSalahHabit', () => {
    expect(isSalahHabit({ presetKey: 'salah' })).toBe(true);
    expect(isSalahHabit({ presetKey: 'water' })).toBe(false);
    expect(isSalahHabit({})).toBe(false);
  });
});

describe('logChipDone', () => {
  test('salah logs a tagged prayer; other habits and a sixth tap log plain units', () => {
    const t = onboarded(['salah', 'water']);
    const s = () => t.store.getState();
    const salah = s().habits.find((h) => h.id === habitId(t, 'salah'))!;
    const water = s().habits.find((h) => h.id === habitId(t, 'water'))!;
    const now = new Date(2026, 11, 1, 12, 0);
    expect(logChipDone(s(), s(), salah, now).log.prayer).toBe('fajr');
    expect(logChipDone(s(), s(), water, now).log).not.toHaveProperty('prayer');
    for (let i = 0; i < 4; i++) logChipDone(s(), s(), salah, now);
    const sixth = logChipDone(s(), s(), salah, now);
    expect(sixth.log).not.toHaveProperty('prayer');
    expect(s().logs.filter((l) => l.habitId === salah.id).map((l) => l.prayer ?? null)).toEqual([
      'fajr', 'dhuhr', 'asr', 'maghrib', 'isha', null,
    ]);
  });
});
