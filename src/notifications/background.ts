import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import {
  ensureNotificationChannels,
  getNotificationPermission,
  syncNotifications,
  type SyncResult,
} from './adapter';
import { plannerInputFrom, planNotifications } from './planner';
import type { AppSnapshot, ScheduledEntry } from './types';

/**
 * Keeps the rolling 7-day schedule fresh. The same `refreshNotifications`
 * runs on app open, after every log, and from a background task, so the OS
 * always holds the current plan even if the app isn't opened for days.
 */

export const NOTIFICATION_REFRESH_TASK = 'mizan-notification-refresh';

/** Background refresh interval. Android's WorkManager runs it at most this often. */
export const REFRESH_INTERVAL_MINUTES = 6 * 60;

/** How the refresh reads and saves app data; supplied by the app (it owns the database). */
export interface NotificationRefreshSource {
  /**
   * Current app data plus the persisted schedule records, or null to skip
   * (e.g. before onboarding). Called in the background too, so it must load
   * from storage itself rather than rely on in-memory state.
   */
  load(): Promise<{ snapshot: AppSnapshot; scheduled: ScheduledEntry[] } | null>;
  /** Persists the new schedule records (e.g. `repo.replaceScheduledNotifications`). */
  save(records: ScheduledEntry[]): Promise<void>;
}

let source: NotificationRefreshSource | null = null;

/** Sets the data source used by `refreshNotifications` and the background task. */
export function setNotificationRefreshSource(next: NotificationRefreshSource): void {
  source = next;
}

/**
 * Plans and syncs notifications now. Skips (returns null) when there is no
 * data yet or notification permission isn't granted. Uses the source given,
 * or the one set with `setNotificationRefreshSource` / `defineNotificationRefreshTask`.
 */
export async function refreshNotifications(
  options: { source?: NotificationRefreshSource; now?: Date } = {},
): Promise<SyncResult | null> {
  const s = options.source ?? source;
  if (!s) throw new Error('Notification refresh source not set: call defineNotificationRefreshTask first.');
  const data = await s.load();
  if (!data) return null;
  if ((await getNotificationPermission()) !== 'granted') return null;
  const now = options.now ?? new Date();
  await ensureNotificationChannels(data.snapshot.settings.language);
  const plan = planNotifications(plannerInputFrom(data.snapshot, now));
  const result = await syncNotifications(plan, data.scheduled, { now });
  await s.save(result.records);
  return result;
}

/**
 * Defines the background task. Import and call this at module scope in the
 * root layout (TaskManager requires definitions at the top level of the
 * bundle, before React renders), passing the data source.
 */
export function defineNotificationRefreshTask(dataSource: NotificationRefreshSource): void {
  source = dataSource;
  if (TaskManager.isTaskDefined(NOTIFICATION_REFRESH_TASK)) return;
  TaskManager.defineTask(NOTIFICATION_REFRESH_TASK, async () => {
    try {
      await refreshNotifications();
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

/**
 * Registers the periodic background refresh (idempotent). Returns false when
 * background tasks are restricted on this device; reminders then refresh on
 * app open only.
 */
export async function registerNotificationRefreshTask(
  minimumIntervalMinutes = REFRESH_INTERVAL_MINUTES,
): Promise<boolean> {
  try {
    const status = await BackgroundTask.getStatusAsync();
    if (status !== BackgroundTask.BackgroundTaskStatus.Available) return false;
    if (await TaskManager.isTaskRegisteredAsync(NOTIFICATION_REFRESH_TASK)) return true;
    await BackgroundTask.registerTaskAsync(NOTIFICATION_REFRESH_TASK, { minimumInterval: minimumIntervalMinutes });
    return true;
  } catch {
    return false;
  }
}

/** Stops the background refresh (e.g. after "delete everything"). */
export async function unregisterNotificationRefreshTask(): Promise<void> {
  try {
    if (await TaskManager.isTaskRegisteredAsync(NOTIFICATION_REFRESH_TASK)) {
      await BackgroundTask.unregisterTaskAsync(NOTIFICATION_REFRESH_TASK);
    }
  } catch {
    // Not registered; nothing to undo.
  }
}
