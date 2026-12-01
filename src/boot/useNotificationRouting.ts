import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { routeForNotification } from './notificationRoutes';

/**
 * Opens the right screen when the user taps one of our notifications, both
 * on a cold start and while the app is running. Waits until `ready` (fonts
 * loaded, onboarding done) so the navigator exists and the route is allowed.
 */
export function useNotificationRouting(ready: boolean): void {
  const response = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (!ready || !response) return;
    if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const id = response.notification.request.identifier;
    if (handled.current === id) return;
    handled.current = id;
    const route = routeForNotification(response.notification.request.content.data);
    try {
      Notifications.clearLastNotificationResponse();
    } catch {
      // Older native module: the ref above still prevents a second navigation.
    }
    if (route) router.navigate(route);
  }, [ready, response]);
}
