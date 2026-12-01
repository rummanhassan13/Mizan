import * as Notifications from 'expo-notifications';
import { AndroidImportance as I, AndroidNotificationVisibility as V, IosAuthorizationStatus } from 'expo-notifications';
import { Platform } from 'react-native';
import { diffSchedule, entryFor, keyFromOsId, osIdFor } from './diff';
import { channelText } from './strings';
import type { ChannelId, NotificationLanguage, PlannedNotification, ScheduledEntry } from './types';

/**
 * The expo-notifications side: Android channels, permission helpers, and
 * syncing a plan with what the OS has pending. Every sync is serialised, so
 * an app-open refresh and a log-triggered refresh never interleave.
 */

/** Android channel ids. Settings are fixed once a channel exists, so these never change. */
export const CHANNEL_IDS: Readonly<Record<ChannelId, string>> = {
  prayer: 'mizan-prayer',
  reminders: 'mizan-reminders',
  nudges: 'mizan-nudges',
};

/** Lantern gold, the accent used for the small notification icon tint. */
const ACCENT = '#C9A24B';

/**
 * Creates (or renames, on language change) the three Android channels:
 * prayer (high importance), reminders (default, content hidden on a secure
 * lock screen as an extra privacy layer), nudges (low importance, silent).
 * No-op on other platforms. Must run before asking permission on Android 13+.
 */
export async function ensureNotificationChannels(language: NotificationLanguage = 'en'): Promise<void> {
  if (Platform.OS !== 'android') return;
  const config: Record<ChannelId, Notifications.NotificationChannelInput> = {
    prayer: {
      ...channelText('prayer', language),
      importance: I.HIGH,
      lockscreenVisibility: V.PUBLIC,
      enableVibrate: true,
      lightColor: ACCENT,
    },
    reminders: {
      ...channelText('reminders', language),
      importance: I.DEFAULT,
      lockscreenVisibility: V.PRIVATE,
      lightColor: ACCENT,
    },
    nudges: {
      ...channelText('nudges', language),
      importance: I.LOW,
      lockscreenVisibility: V.PUBLIC,
      showBadge: false,
    },
  };
  await Promise.all(
    (Object.keys(config) as ChannelId[]).map((c) =>
      Notifications.setNotificationChannelAsync(CHANNEL_IDS[c], config[c]),
    ),
  );
}

export type NotificationPermission = 'granted' | 'denied' | 'blocked' | 'undetermined';

function toPermission(s: Notifications.NotificationPermissionsStatus): NotificationPermission {
  if (s.granted || s.ios?.status === IosAuthorizationStatus.PROVISIONAL) return 'granted';
  if (s.status === 'undetermined') return 'undetermined';
  return s.canAskAgain ? 'denied' : 'blocked';
}

/** Current notification permission, without prompting. `blocked` means "open system settings". */
export async function getNotificationPermission(): Promise<NotificationPermission> {
  return toPermission(await Notifications.getPermissionsAsync());
}

/**
 * Asks for notification permission. Creates the Android channels first,
 * because Android 13+ only shows the prompt once a channel exists.
 */
export async function requestNotificationPermission(
  language: NotificationLanguage = 'en',
): Promise<NotificationPermission> {
  await ensureNotificationChannels(language);
  const current = await Notifications.getPermissionsAsync();
  if (current.granted || !current.canAskAgain) return toPermission(current);
  return toPermission(
    await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowSound: true, allowBadge: false },
    }),
  );
}

/**
 * False only when the user could allow exact alarms (Android 12+ "Alarms &
 * reminders") but hasn't, so screens offer the "Allow exact reminders" row
 * only when it can do something. Without the access Android may deliver
 * reminders a few minutes late.
 *
 * The app does not declare SCHEDULE_EXACT_ALARM today (app.json), so the
 * permission can't be asked for (`canAskAgain` is false) and this returns
 * true: reminders are scheduled best-effort and no dead-end row is shown.
 * Declaring the permission later brings the row back without code changes.
 */
export async function canScheduleExactAlarms(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    const r = await Notifications.getExactAlarmPermissionsAsync();
    return r.granted || !r.canAskAgain;
  } catch {
    return true;
  }
}

/**
 * Opens the system screen where the user can allow exact alarms; resolves
 * with the new state when they return. Needs SCHEDULE_EXACT_ALARM in app config.
 */
export async function openExactAlarmSettings(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    return (await Notifications.requestExactAlarmPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/**
 * Shows notifications that arrive while the app is open (banner and list,
 * with sound). Call once at module scope in the root layout.
 */
export function configureForegroundNotifications(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/** The OS request for one planned notification. Exported for tests. */
export function requestFor(n: PlannedNotification): Notifications.NotificationRequestInput {
  const quiet = n.channel === 'nudges';
  return {
    identifier: osIdFor(n),
    content: {
      title: n.title,
      body: n.body,
      data: n.data,
      sound: quiet ? false : 'default',
      color: ACCENT,
      threadIdentifier: n.channel,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(n.fireAt),
      channelId: CHANNEL_IDS[n.channel],
    },
  };
}

export interface SyncResult {
  /** What is now scheduled: persist this (e.g. `replaceScheduledNotifications`). */
  records: ScheduledEntry[];
  scheduled: number;
  cancelled: number;
  failed: number;
}

let queue: Promise<unknown> = Promise.resolve();

/** Runs async work one at a time, in call order. */
function exclusive<T>(work: () => Promise<T>): Promise<T> {
  const run = queue.then(work, work);
  queue = run.catch(() => undefined);
  return run;
}

async function pendingIds(): Promise<Set<string> | undefined> {
  try {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    return new Set(all.map((r) => r.identifier));
  } catch {
    return undefined;
  }
}

/**
 * Brings the OS in line with the plan: cancels what is stale or gone,
 * schedules what is new or changed, leaves unchanged ones alone. Returns the
 * records to persist. Failures to schedule one notification don't stop the rest.
 */
export function syncNotifications(
  plan: readonly PlannedNotification[],
  scheduled: readonly ScheduledEntry[],
  options: { now?: Date } = {},
): Promise<SyncResult> {
  return exclusive(async () => {
    const now = options.now ?? new Date();
    const diff = diffSchedule(plan, scheduled, { now, pendingIds: await pendingIds() });
    let cancelled = 0;
    for (const id of diff.toCancel) {
      try {
        await Notifications.cancelScheduledNotificationAsync(id);
        cancelled += 1;
      } catch {
        // Already gone; nothing to do.
      }
    }
    const records = [...diff.keep];
    let failed = 0;
    for (const n of diff.toSchedule) {
      try {
        await Notifications.scheduleNotificationAsync(requestFor(n));
        records.push(entryFor(n));
      } catch {
        failed += 1;
      }
    }
    records.sort((a, b) => (a.fireAt < b.fireAt ? -1 : a.fireAt > b.fireAt ? 1 : 0));
    return { records, scheduled: diff.toSchedule.length - failed, cancelled, failed };
  });
}

/**
 * Cancels every notification this app scheduled (for "delete everything" or
 * when the user turns all reminders off). Returns the empty record list to persist.
 */
export function cancelAllNotifications(): Promise<ScheduledEntry[]> {
  return exclusive(async () => {
    const ids = (await pendingIds()) ?? new Set<string>();
    for (const id of ids) {
      if (keyFromOsId(id) === null) continue;
      try {
        await Notifications.cancelScheduledNotificationAsync(id);
      } catch {
        // Already gone.
      }
    }
    return [];
  });
}
