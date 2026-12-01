import { refreshNotifications } from './background';

/**
 * The one debounced "re-plan reminders soon" used across the app. Screens
 * call it after a log, undo, habit edit or settings change; the root layout
 * also calls it whenever the store's habits, logs, settings or excused
 * periods change. A burst of calls leads to a single refresh.
 *
 * Fire-and-forget: it never throws, and does nothing until the root layout
 * has set the refresh source (`defineNotificationRefreshTask`).
 */

export const REFRESH_DEBOUNCE_MS = 1500;

let timer: ReturnType<typeof setTimeout> | null = null;
let running: Promise<unknown> | null = null;
let again = false;

function run(): void {
  if (running) {
    // A refresh is in flight: run once more when it finishes, with fresh data.
    again = true;
    return;
  }
  try {
    running = refreshNotifications()
      .catch(() => undefined)
      .finally(() => {
        running = null;
        if (again) {
          again = false;
          run();
        }
      });
  } catch {
    // No refresh source yet; reminders sync on the next app open.
    running = null;
  }
}

/** Re-plans the rolling reminder schedule after a short quiet period. */
export function requestNotificationRefresh(delayMs: number = REFRESH_DEBOUNCE_MS): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    run();
  }, delayMs);
}

/** Re-plans right away (app open, foreground), cancelling any pending debounce. */
export function refreshNotificationsNow(): void {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  run();
}

/** For tests: drops any pending refresh. */
export function cancelPendingNotificationRefresh(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  again = false;
}
