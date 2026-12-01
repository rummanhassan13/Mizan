import type { Log } from '../../engine/types';
import type { PrayerSettings } from '../../prayer/times';
import type { NotificationPrefs, PlannedNotification, PlannerInput, ReminderHabit } from '../types';

/**
 * Test fixtures. Jest runs in UTC, so London in winter keeps device-local
 * clock times equal to London's, which makes expectations readable.
 */

export const london = { latitude: 51.51, longitude: -0.13 };
export const prayerSettings: PrayerSettings = {
  method: 'MoonsightingCommittee',
  asr: 'standard',
  highLatitudeRule: 'recommended',
};

export const noSunnah = {
  monThu: false,
  whiteDays: false,
  friday: false,
  lastTenNights: false,
  dhulHijjah: false,
  ashura: false,
  shawwal: false,
};

export const prefs = (over: Partial<NotificationPrefs> = {}): NotificationPrefs => ({
  prayerReminders: true,
  prayerHeadsUpMin: 0,
  checkIns: true,
  habitReminders: true,
  ramadanCountdown: false,
  quietHours: { enabled: true, start: '22:30', end: '06:00' },
  sunnah: { ...noSunnah },
  ...over,
});

export const habit = (over: Partial<ReminderHabit> & { id: string }): ReminderHabit => ({
  categoryKey: 'huquq_allah',
  kind: 'good',
  schedule: { type: 'daily' },
  shade: 0,
  createdOn: '2026-01-01',
  name: over.id,
  reminders: [],
  ...over,
});

export const salah = habit({
  id: 'salah',
  name: 'Five daily salah',
  presetKey: 'salah',
  targetCount: 5,
  marblePerUnit: true,
  excuseGroup: 'salah_fasting',
});

let seq = 0;
export const log = (habitId: string, localDate: string, over: Partial<Log> = {}): Log => ({
  id: `log${++seq}`,
  habitId,
  localDate,
  type: 'done',
  count: 1,
  createdAt: `${localDate}T08:00:${String(seq % 60).padStart(2, '0')}.000Z`,
  ...over,
});

/** Wednesday 2 December 2026, 05:00 local (before Fajr in London). */
export const WED_5AM = new Date(2026, 11, 2, 5, 0);

export const input = (over: Partial<PlannerInput> = {}): PlannerInput => ({
  now: WED_5AM,
  language: 'en',
  prefs: prefs(),
  location: london,
  prayerSettings,
  habits: [salah],
  todayLogs: [],
  excused: [],
  hijriOffset: 0,
  ...over,
});

export const ofKind = (plan: PlannedNotification[], kind: PlannedNotification['kind']) =>
  plan.filter((n) => n.kind === kind);

export const hhmm = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export const localDay = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
