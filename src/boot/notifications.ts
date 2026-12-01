import { getRepository } from '../db/client';
import {
  configureForegroundNotifications,
  defineNotificationRefreshTask,
  requestNotificationRefresh,
  type NotificationRefreshSource,
} from '../notifications';
import { getMizanStore, type MizanState, type MizanStore } from '../store';

/**
 * Wires the notification planner to the app's data. Runs at module scope of
 * the root layout, so the background task (which can start without any React
 * tree, in a headless JS context) finds its definition and its data source.
 */

/**
 * Reads the snapshot from the store. In a headless background run
 * `getMizanStore()` opens the database first; `refreshToday()` makes sure a
 * stale in-memory date (app left open overnight) is moved on and finished
 * months are sealed before planning. Sealing here is safe: the ceremony
 * still owed is stored on the jar row (`sealSeenAt`), so the next open in
 * any JS context plays the cork and slide and offers the review.
 */
export const storeNotificationSource: NotificationRefreshSource = {
  async load() {
    const store = getMizanStore();
    store.getState().refreshToday();
    const s = store.getState();
    if (!s.ready || !s.settings.onboarded) return null;
    return {
      snapshot: {
        settings: s.settings,
        habits: s.habits,
        // The planner only reads today's logs (to skip done reminders).
        logs: s.logs.filter((l) => l.localDate >= s.today),
        excused: s.excused,
      },
      scheduled: getRepository().listScheduledNotifications(),
    };
  },
  async save(records) {
    getRepository().replaceScheduledNotifications(records);
  },
};

let defined = false;

/** Module-scope setup: foreground presentation and the background refresh task. */
export function setupNotifications(): void {
  if (defined) return;
  defined = true;
  try {
    configureForegroundNotifications();
  } catch {
    // Not available (tests, web); notifications are simply not shown in the foreground.
  }
  defineNotificationRefreshTask(storeNotificationSource);
}

/** The slices whose change can alter the reminder plan. */
function planInputs(s: MizanState) {
  return [s.settings, s.habits, s.logs, s.excused] as const;
}

/**
 * Re-plans reminders (debounced) whenever habits, logs, settings or excused
 * periods change, however they changed: a screen, a backup import or the
 * onboarding finish. Returns the unsubscribe function.
 */
export function watchStoreForReminders(store: MizanStore): () => void {
  let prev = planInputs(store.getState());
  return store.subscribe((state) => {
    const next = planInputs(state);
    if (next.some((v, i) => v !== prev[i])) {
      prev = next;
      requestNotificationRefresh();
    }
  });
}
