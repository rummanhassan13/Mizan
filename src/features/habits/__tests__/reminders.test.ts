import {
  canAddReminder,
  clampReminderOffset,
  defaultClockReminder,
  defaultPrayerReminder,
  duplicateReminderIndexes,
  formatClockTime,
  formatReminder,
  hasDuplicateReminders,
  MAX_REMINDERS,
  normaliseClock,
  parseReminder,
  reminderInQuietHours,
  removeReminder,
  replaceReminder,
  sortReminders,
  switchReminderKind,
} from '../reminders';
import type { HabitReminder } from '../../../db/types';

describe('parseReminder', () => {
  test.each([
    ['07:30', { kind: 'clock', time: '07:30' }],
    ['7:05', { kind: 'clock', time: '07:05' }],
    ['23:59', { kind: 'clock', time: '23:59' }],
    ['fajr', { kind: 'prayer', prayer: 'fajr', offsetMin: 0 }],
    ['Fajr+10', { kind: 'prayer', prayer: 'fajr', offsetMin: 10 }],
    ['isha - 15', { kind: 'prayer', prayer: 'isha', offsetMin: -15 }],
    ['after Fajr', { kind: 'prayer', prayer: 'fajr', offsetMin: 10 }],
    ['10 min after maghrib', { kind: 'prayer', prayer: 'maghrib', offsetMin: 10 }],
    ['15 before isha', { kind: 'prayer', prayer: 'isha', offsetMin: -15 }],
    ['zuhr 20', { kind: 'prayer', prayer: 'dhuhr', offsetMin: 20 }],
    ['عصر', { kind: 'prayer', prayer: 'asr', offsetMin: 0 }],
  ])('%s', (text, expected) => {
    expect(parseReminder(text)).toEqual(expected);
  });

  test.each(['', '24:00', '7:60', 'lunch', 'fajr isha', 'fajr 10 20', 'fajr+500'])('rejects %p', (text) => {
    expect(parseReminder(text)).toBeNull();
  });
});

describe('formatting', () => {
  test('clock in English is 12-hour, Urdu 24-hour', () => {
    expect(formatClockTime('07:30', 'en')).toBe('7:30 AM');
    expect(formatClockTime('00:05', 'en')).toBe('12:05 AM');
    expect(formatClockTime('12:00', 'en')).toBe('12:00 PM');
    expect(formatClockTime('21:15', 'en')).toBe('9:15 PM');
    expect(formatClockTime('21:15', 'ur')).toBe('21:15');
  });

  test('reminder phrases', () => {
    expect(formatReminder({ kind: 'clock', time: '06:00' }, 'en')).toBe('At 6:00 AM');
    expect(formatReminder({ kind: 'prayer', prayer: 'fajr', offsetMin: 10 }, 'en')).toBe('10 min after Fajr');
    expect(formatReminder({ kind: 'prayer', prayer: 'isha', offsetMin: -15 }, 'en')).toBe('15 min before Isha');
    expect(formatReminder({ kind: 'prayer', prayer: 'asr', offsetMin: 0 }, 'en')).toBe('At Asr');
    expect(formatReminder({ kind: 'prayer', prayer: 'fajr', offsetMin: 10 }, 'ur')).toContain('فجر');
  });

  test('round trip through parse', () => {
    const r: HabitReminder = { kind: 'prayer', prayer: 'maghrib', offsetMin: 10 };
    expect(parseReminder(formatReminder(r, 'en'))).toEqual(r);
  });
});

describe('list helpers', () => {
  const list: HabitReminder[] = [
    { kind: 'prayer', prayer: 'isha', offsetMin: 5 },
    { kind: 'clock', time: '21:00' },
    { kind: 'prayer', prayer: 'fajr', offsetMin: 10 },
    { kind: 'clock', time: '06:30' },
  ];

  test('sorts clock times first, then prayers in order', () => {
    expect(sortReminders(list)).toEqual([list[3], list[1], list[2], list[0]]);
  });

  test('duplicates', () => {
    expect(hasDuplicateReminders(list)).toBe(false);
    const dup = [...list, { kind: 'clock', time: '21:00' } as HabitReminder];
    expect(hasDuplicateReminders(dup)).toBe(true);
    expect(duplicateReminderIndexes(dup)).toEqual([4]);
  });

  test('defaults avoid times and prayers already used', () => {
    expect(defaultClockReminder([])).toEqual({ kind: 'clock', time: '08:00' });
    expect(defaultClockReminder([{ kind: 'clock', time: '08:00' }])).toEqual({ kind: 'clock', time: '12:00' });
    expect(defaultPrayerReminder([])).toEqual({ kind: 'prayer', prayer: 'fajr', offsetMin: 10 });
    expect(defaultPrayerReminder([{ kind: 'prayer', prayer: 'fajr', offsetMin: 0 }])).toMatchObject({ prayer: 'dhuhr' });
  });

  test('cap', () => {
    const many = Array.from({ length: MAX_REMINDERS }, (_, i) => ({ kind: 'clock', time: `0${i}:00` }) as HabitReminder);
    expect(canAddReminder(many)).toBe(false);
    expect(canAddReminder(many.slice(1))).toBe(true);
  });

  test('replace, remove, switch kind', () => {
    expect(replaceReminder(list, 1, { kind: 'clock', time: '22:00' })[1]).toEqual({ kind: 'clock', time: '22:00' });
    expect(replaceReminder(list, 9, { kind: 'clock', time: '22:00' })).toEqual(list);
    expect(removeReminder(list, 0)).toHaveLength(3);
    const switched = switchReminderKind(list, 1, 'prayer');
    expect(switched[1]).toEqual({ kind: 'prayer', prayer: 'dhuhr', offsetMin: 10 });
    expect(switchReminderKind(list, 1, 'clock')).toEqual(list);
  });

  test('offset clamp and clock normalising', () => {
    expect(clampReminderOffset(12)).toBe(10);
    expect(clampReminderOffset(-500)).toBe(-120);
    expect(clampReminderOffset(999)).toBe(180);
    expect(clampReminderOffset(Number.NaN)).toBe(0);
    expect(normaliseClock(' 9:05 ')).toBe('09:05');
  });
});

describe('reminderInQuietHours', () => {
  const quiet = { enabled: true, start: '22:30', end: '06:00' };
  test('clock reminders inside quiet hours (wrapping past midnight) are flagged', () => {
    expect(reminderInQuietHours({ kind: 'clock', time: '23:00' }, quiet)).toBe(true);
    expect(reminderInQuietHours({ kind: 'clock', time: '05:59' }, quiet)).toBe(true);
    expect(reminderInQuietHours({ kind: 'clock', time: '06:00' }, quiet)).toBe(false);
    expect(reminderInQuietHours({ kind: 'clock', time: '21:00' }, quiet)).toBe(false);
  });
  test('prayer-anchored reminders are exempt, and disabled quiet hours flag nothing', () => {
    expect(reminderInQuietHours({ kind: 'prayer', prayer: 'isha', offsetMin: 120 }, quiet)).toBe(false);
    expect(reminderInQuietHours({ kind: 'clock', time: '23:00' }, { ...quiet, enabled: false })).toBe(false);
    expect(reminderInQuietHours({ kind: 'clock', time: '23:00' }, null)).toBe(false);
  });
});
