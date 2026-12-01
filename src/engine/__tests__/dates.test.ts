import { addDays, diffDays, eachDay, gregorianMonthDays, weekday } from '../dates';

describe('dates', () => {
  it('adds days across month, year and leap boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });

  it('is not affected by daylight-saving changes', () => {
    // Clocks change in Europe and North America around these dates.
    expect(addDays('2027-03-27', 1)).toBe('2027-03-28');
    expect(addDays('2027-10-30', 2)).toBe('2027-11-01');
    expect(diffDays('2027-03-01', '2027-04-01')).toBe(31);
  });

  it('knows weekdays', () => {
    expect(weekday('2026-12-01')).toBe(2); // Tuesday
    expect(weekday('2026-12-07')).toBe(1); // Monday
  });

  it('lists inclusive ranges and month days', () => {
    expect(eachDay('2026-12-30', '2027-01-02')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
    expect(eachDay('2026-12-02', '2026-12-01')).toEqual([]);
    expect(gregorianMonthDays(2027, 2)).toHaveLength(28);
    expect(gregorianMonthDays(2026, 12)[30]).toBe('2026-12-31');
  });
});
