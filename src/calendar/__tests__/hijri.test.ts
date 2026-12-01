import {
  fromHijri,
  hijriMonthDays,
  offsetForConfirmedRamadan,
  periodFor,
  periodKeyFor,
  periodLabel,
  ramadanCountdown,
  toHijri,
} from '../hijri';

describe('Hijri dates (Umm al-Qura)', () => {
  it('puts the expected start of Ramadan 1448 on 8 Feb 2027', () => {
    expect(toHijri('2027-02-08')).toEqual({ year: 1448, month: 9, day: 1 });
    expect(fromHijri({ year: 1448, month: 9, day: 1 })).toBe('2027-02-08');
  });

  it('shifts by the user offset for local moon sighting', () => {
    // A day behind (e.g. local sighting a day later): 8 Feb is still 29/30 Sha'ban.
    expect(toHijri('2027-02-08', -1).month).toBe(8);
    expect(toHijri('2027-02-09', -1)).toEqual({ year: 1448, month: 9, day: 1 });
    expect(fromHijri({ year: 1448, month: 9, day: 1 }, -1)).toBe('2027-02-09');
  });

  it('round-trips every day of a year', () => {
    let d = '2026-12-01';
    for (let i = 0; i < 366; i++) {
      const h = toHijri(d);
      expect(fromHijri(h)).toBe(d);
      d = new Date(Date.parse(d) + 86_400_000).toISOString().slice(0, 10);
    }
  });

  it('gives months of 29 or 30 contiguous days', () => {
    for (let m = 1; m <= 12; m++) {
      const days = hijriMonthDays(1448, m);
      expect([29, 30]).toContain(days.length);
      const next = m === 12 ? hijriMonthDays(1449, 1) : hijriMonthDays(1448, m + 1);
      const last = new Date(Date.parse(days[days.length - 1]) + 86_400_000).toISOString().slice(0, 10);
      expect(next[0]).toBe(last);
    }
  });
});

describe('month periods', () => {
  it('builds Gregorian and Hijri jars', () => {
    expect(periodKeyFor('2026-12-01', 'gregorian')).toBe('2026-12');
    const key = periodKeyFor('2027-02-10', 'hijri');
    expect(key).toBe('1448-09');
    const p = periodFor(key, 'hijri');
    expect(p.days[0]).toBe('2027-02-08');
    expect(periodFor('2027-02', 'gregorian').days).toHaveLength(28);
  });

  it('rejects malformed keys instead of looping on NaN dates', () => {
    for (const bad of ['nope', '', '2026', '2026-13', '2026-00', '2026-1', '1448-07-01', ' 2026-12']) {
      expect(() => periodFor(bad, 'gregorian')).toThrow(RangeError);
      expect(() => periodFor(bad, 'hijri')).toThrow(RangeError);
    }
  });

  it('labels jars for the cork', () => {
    expect(periodLabel('1448-07', 'hijri')).toBe('Rajab 1448');
    expect(periodLabel('2026-12', 'gregorian')).toBe('December 2026');
  });
});

describe('Ramadan countdown', () => {
  it('counts down from today', () => {
    const c = ramadanCountdown('2026-12-01');
    expect(c.start).toBe('2027-02-08');
    expect(c.daysUntil).toBe(69);
    expect(c.inRamadan).toBe(false);
    expect(c.prominent).toBe(false);
  });

  it("grows prominent in Sha'ban and nudges at 30, 10, 3 and 1 days", () => {
    expect(ramadanCountdown('2027-01-09').nudge).toBe(30);
    expect(ramadanCountdown('2027-01-29')).toMatchObject({ nudge: 10, prominent: true });
    expect(ramadanCountdown('2027-02-05').nudge).toBe(3);
    expect(ramadanCountdown('2027-02-07').nudge).toBe(1);
    expect(ramadanCountdown('2027-02-06').nudge).toBeNull();
  });

  it('reports the day of Ramadan once it starts', () => {
    expect(ramadanCountdown('2027-02-10')).toMatchObject({ inRamadan: true, dayOfRamadan: 3 });
  });

  it('turns a confirmed first day into a Hijri offset', () => {
    expect(offsetForConfirmedRamadan('2027-02-08')).toBe(0);
    expect(offsetForConfirmedRamadan('2027-02-09')).toBe(-1);
    expect(offsetForConfirmedRamadan('2027-02-07')).toBe(1);
  });
});
