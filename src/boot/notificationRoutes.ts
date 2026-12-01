/**
 * Where a tapped notification should take the user. Pure, so it is tested
 * without expo-notifications. `data` is what the planner put on the
 * notification: `key`, `kind`, `date`, plus `ref`/`habitId`.
 */
export type NotificationRoute = '/prayer' | '/';

export function routeForNotification(data: unknown): NotificationRoute | null {
  if (!data || typeof data !== 'object') return null;
  const kind = (data as Record<string, unknown>).kind;
  switch (kind) {
    case 'prayer':
    case 'headsUp':
    case 'checkIn':
      return '/prayer';
    case 'habit':
    case 'sunnah':
    case 'ramadan':
      return '/';
    default:
      return null;
  }
}
