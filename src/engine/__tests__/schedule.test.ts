import { expectedUnits, isExcused, isScheduled } from '../schedule';
import type { ExcusedPeriod } from '../types';
import { fakeHijri, habit } from './helpers';

describe('schedule', () => {
  it('respects creation and archive dates', () => {
    const h = habit({ id: 'h', createdOn: '2026-12-05', archivedOn: '2026-12-10' });
    expect(isScheduled(h, '2026-12-04', fakeHijri)).toBe(false);
    expect(isScheduled(h, '2026-12-05', fakeHijri)).toBe(true);
    expect(isScheduled(h, '2026-12-09', fakeHijri)).toBe(true);
    expect(isScheduled(h, '2026-12-10', fakeHijri)).toBe(false);
  });

  it('handles chosen weekdays', () => {
    const h = habit({ id: 'h', schedule: { type: 'weekdays', days: [5] } });
    expect(isScheduled(h, '2026-12-04', fakeHijri)).toBe(true); // Friday
    expect(isScheduled(h, '2026-12-05', fakeHijri)).toBe(false);
  });

  it('handles Mondays and Thursdays', () => {
    const h = habit({ id: 'h', schedule: { type: 'sunnah', rule: 'mon_thu' } });
    const due = ['2026-12-07', '2026-12-10'];
    const notDue = ['2026-12-08', '2026-12-09', '2026-12-11', '2026-12-12', '2026-12-13'];
    due.forEach((d) => expect(isScheduled(h, d, fakeHijri)).toBe(true));
    notDue.forEach((d) => expect(isScheduled(h, d, fakeHijri)).toBe(false));
  });

  it('handles the white days from the Hijri calendar', () => {
    const h = habit({ id: 'h', schedule: { type: 'sunnah', rule: 'white_days' } });
    expect(isScheduled(h, '2026-12-12', fakeHijri)).toBe(false);
    expect(isScheduled(h, '2026-12-13', fakeHijri)).toBe(true);
    expect(isScheduled(h, '2026-12-15', fakeHijri)).toBe(true);
    expect(isScheduled(h, '2026-12-16', fakeHijri)).toBe(false);
  });

  it('watches bad habits every day', () => {
    const h = habit({ id: 'h', kind: 'bad', schedule: { type: 'weekdays', days: [1] } });
    expect(isScheduled(h, '2026-12-08', fakeHijri)).toBe(true);
    expect(expectedUnits(h)).toBe(1);
  });

  it('counts one unit per prayer for salah', () => {
    expect(expectedUnits(habit({ id: 's', targetCount: 5, marblePerUnit: true }))).toBe(5);
    expect(expectedUnits(habit({ id: 'w', targetCount: 8 }))).toBe(1);
  });

  describe('excused periods', () => {
    const salah = habit({ id: 'salah', excuseGroup: 'salah_fasting' });
    const dhikr = habit({ id: 'dhikr' });
    const p = (scope: ExcusedPeriod['scope'], end: string | null = '2026-12-07'): ExcusedPeriod[] => [
      { id: 'e', start: '2026-12-01', end, scope },
    ];

    it('pauses only salah and fasting under that scope', () => {
      expect(isExcused(salah, '2026-12-03', p('salah_fasting'))).toBe(true);
      expect(isExcused(dhikr, '2026-12-03', p('salah_fasting'))).toBe(false);
    });

    it('pauses everything under the all scope', () => {
      expect(isExcused(dhikr, '2026-12-03', p('all'))).toBe(true);
    });

    it('is inclusive of the end date and open-ended when end is null', () => {
      expect(isExcused(salah, '2026-12-07', p('all'))).toBe(true);
      expect(isExcused(salah, '2026-12-08', p('all'))).toBe(false);
      expect(isExcused(salah, '2027-03-01', p('all', null))).toBe(true);
    });
  });
});
