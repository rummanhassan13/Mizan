import { addDays } from '../../engine/dates';
import { formatGregorian, formatHijri, fromHijri, hijriMonthDays, periodLabel, toHijri } from '../hijri';
import {
  gregorianToHijri,
  hijriMonthLength,
  hijriToGregorian,
  isInUmalquraTable,
  type HijriDate,
} from '../umalqura';
import { UMALQURA_FIRST_YEAR, UMALQURA_LAST_YEAR, UMALQURA_MONTH_MASKS } from '../umalquraTable';

/** Reference conversion with Node's ICU data (the source the table was generated from). */
function intlHijri(date: string, calendar: 'islamic-umalqura' | 'islamic-civil'): HijriDate {
  const f = new Intl.DateTimeFormat(`en-u-ca-${calendar}-nu-latn`, {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  });
  const [y, m, d] = date.split('-').map(Number);
  const parts = f.formatToParts(new Date(Date.UTC(y, m - 1, d, 12)));
  const get = (t: string) => parseInt(parts.find((p) => p.type === t)?.value ?? '', 10);
  return { year: get('year'), month: get('month'), day: get('day') };
}

describe('table-based Umm al-Qura', () => {
  it('matches Intl islamic-umalqura for every day from 2020 to 2040', () => {
    const mismatches: string[] = [];
    for (let d = '2020-01-01'; d <= '2040-12-31'; d = addDays(d, 1)) {
      const ours = gregorianToHijri(d);
      const ref = intlHijri(d, 'islamic-umalqura');
      if (ours.year !== ref.year || ours.month !== ref.month || ours.day !== ref.day) {
        mismatches.push(`${d}: ${JSON.stringify(ours)} vs ${JSON.stringify(ref)}`);
      }
    }
    expect(mismatches).toEqual([]);
  });

  it('matches Intl on the 1st of every month across the whole table', () => {
    for (let y = UMALQURA_FIRST_YEAR; y <= UMALQURA_LAST_YEAR; y++) {
      for (let m = 1; m <= 12; m++) {
        const g = hijriToGregorian({ year: y, month: m, day: 1 });
        expect(intlHijri(g, 'islamic-umalqura')).toEqual({ year: y, month: m, day: 1 });
        expect(intlHijri(addDays(g, -1), 'islamic-umalqura').day).toBeGreaterThanOrEqual(29);
      }
    }
  });

  it('has one 12-bit mask per year in the table', () => {
    expect(UMALQURA_MONTH_MASKS).toHaveLength(UMALQURA_LAST_YEAR - UMALQURA_FIRST_YEAR + 1);
    for (const mask of UMALQURA_MONTH_MASKS) expect(mask).toBeLessThan(1 << 12);
  });

  it('round-trips every day of the table', () => {
    const start = hijriToGregorian({ year: UMALQURA_FIRST_YEAR, month: 1, day: 1 });
    const end = addDays(hijriToGregorian({ year: UMALQURA_LAST_YEAR, month: 12, day: 1 }), 28);
    for (let d = start; d <= end; d = addDays(d, 1)) {
      expect(hijriToGregorian(gregorianToHijri(d))).toBe(d);
    }
  });

  it('knows which dates are in the table', () => {
    expect(isInUmalquraTable('1979-11-21')).toBe(true);
    expect(isInUmalquraTable('1979-11-20')).toBe(false);
    expect(isInUmalquraTable('2026-12-01')).toBe(true);
    expect(isInUmalquraTable('2100-01-01')).toBe(false);
  });

  it('falls back to the tabular calendar outside the table', () => {
    for (const d of ['1900-03-01', '1950-07-15', '1979-11-01', '2090-05-05', '2150-01-01']) {
      expect(isInUmalquraTable(d)).toBe(false);
      expect(gregorianToHijri(d)).toEqual(intlHijri(d, 'islamic-civil'));
    }
    const h = gregorianToHijri('1950-07-15');
    expect(hijriToGregorian(h)).toBe('1950-07-15');
  });

  it('gives month lengths of 29 or 30, inside and outside the table', () => {
    expect(hijriMonthLength(1448, 9)).toBe(hijriMonthDays(1448, 9).length);
    for (const y of [1300, 1448, 1600]) {
      for (let m = 1; m <= 12; m++) expect([29, 30]).toContain(hijriMonthLength(y, m));
    }
  });

  it('rejects impossible Hijri dates', () => {
    const len = hijriMonthLength(1448, 1);
    expect(() => hijriToGregorian({ year: 1448, month: 1, day: len + 1 })).toThrow(RangeError);
    expect(() => hijriToGregorian({ year: 1448, month: 13, day: 1 })).toThrow(RangeError);
    expect(() => hijriToGregorian({ year: 1448, month: 1, day: 0 })).toThrow(RangeError);
  });
});

describe('Hijri helpers on top of the table', () => {
  it('applies the offset in both directions', () => {
    for (const offset of [-2, -1, 0, 1, 2]) {
      for (let d = '2026-11-01'; d <= '2027-03-31'; d = addDays(d, 1)) {
        expect(fromHijri(toHijri(d, offset), offset)).toBe(d);
      }
    }
  });

  it('labels months in English and Urdu without Intl', () => {
    expect(periodLabel('1448-09', 'hijri', 'ur')).toBe('رمضان 1448');
    expect(periodLabel('2026-12', 'gregorian', 'ur')).toBe('دسمبر 2026');
    expect(formatHijri({ year: 1448, month: 7, day: 12 })).toBe('12 Rajab 1448');
    expect(formatGregorian('2026-12-01')).toBe('1 December 2026');
  });
});
