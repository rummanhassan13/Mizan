import type { NotificationPrefs } from '../../db/types';

/** True when any reminder would be scheduled (so permission is worth asking for). */
export function anyReminderOn(p: NotificationPrefs): boolean {
  return (
    p.prayerReminders ||
    p.prayerHeadsUpMin > 0 ||
    p.checkIns ||
    p.habitReminders ||
    p.ramadanCountdown ||
    Object.values(p.sunnah).some(Boolean)
  );
}

/** How many Sunnah nudges are on. */
export function sunnahOnCount(p: NotificationPrefs): number {
  return Object.values(p.sunnah).filter(Boolean).length;
}

/** The order Sunnah nudges are listed in (matches the plan's table). */
export const SUNNAH_KEYS = ['monThu', 'whiteDays', 'friday', 'lastTenNights', 'dhulHijjah', 'ashura', 'shawwal'] as const;
export type SunnahKey = (typeof SUNNAH_KEYS)[number];

/** Quiet hours that start and end at the same minute would silence nothing. */
export function quietHoursEmpty(q: NotificationPrefs['quietHours']): boolean {
  return q.start === q.end;
}
