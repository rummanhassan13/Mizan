import { osIdFor } from '../diff';
import { planNotifications } from '../planner';
import { input } from './helpers';

const mockPending = new Map<string, unknown>();

jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('expo-notifications', () => ({
  AndroidImportance: { LOW: 4, DEFAULT: 5, HIGH: 6 },
  AndroidNotificationVisibility: { PUBLIC: 1, PRIVATE: 2 },
  IosAuthorizationStatus: { PROVISIONAL: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted', canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted', canAskAgain: true })),
  getExactAlarmPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: true })),
  requestExactAlarmPermissionsAsync: jest.fn(async () => ({ granted: true })),
  setNotificationHandler: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(async () => [...mockPending.keys()].map((identifier) => ({ identifier }))),
  scheduleNotificationAsync: jest.fn(async (req: { identifier: string }) => {
    mockPending.set(req.identifier, req);
    return req.identifier;
  }),
  cancelScheduledNotificationAsync: jest.fn(async (id: string) => {
    mockPending.delete(id);
  }),
}));

jest.mock('expo-task-manager', () => {
  const tasks = new Map<string, () => Promise<unknown>>();
  return {
    __tasks: tasks,
    isTaskDefined: (name: string) => tasks.has(name),
    defineTask: (name: string, fn: () => Promise<unknown>) => tasks.set(name, fn),
    isTaskRegisteredAsync: jest.fn(async () => false),
  };
});
jest.mock('expo-background-task', () => ({
  BackgroundTaskResult: { Success: 1, Failed: 2 },
  BackgroundTaskStatus: { Restricted: 1, Available: 2 },
  getStatusAsync: jest.fn(async () => 2),
  registerTaskAsync: jest.fn(async () => undefined),
  unregisterTaskAsync: jest.fn(async () => undefined),
}));

import * as Notifications from 'expo-notifications';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import {
  canScheduleExactAlarms,
  CHANNEL_IDS,
  cancelAllNotifications,
  ensureNotificationChannels,
  getNotificationPermission,
  requestFor,
  requestNotificationPermission,
  syncNotifications,
} from '../adapter';
import {
  defineNotificationRefreshTask,
  NOTIFICATION_REFRESH_TASK,
  refreshNotifications,
  registerNotificationRefreshTask,
} from '../background';
import { prefs, salah, london } from './helpers';

const mocked = Notifications as jest.Mocked<typeof Notifications>;
const NOW = new Date(2026, 11, 2, 12, 30);

beforeEach(() => {
  mockPending.clear();
  jest.clearAllMocks();
});

describe('channels and permission', () => {
  it('creates three channels, hiding reminder content on the lock screen', async () => {
    await ensureNotificationChannels('ur');
    expect(mocked.setNotificationChannelAsync).toHaveBeenCalledTimes(3);
    const reminders = mocked.setNotificationChannelAsync.mock.calls.find(([id]) => id === CHANNEL_IDS.reminders)!;
    expect(reminders[1]).toMatchObject({ name: 'یاد دہانیاں', lockscreenVisibility: 2 });
  });

  it('creates channels before asking, and maps permission states', async () => {
    mocked.getPermissionsAsync.mockResolvedValueOnce({ granted: false, status: 'undetermined', canAskAgain: true } as never);
    await requestNotificationPermission();
    expect(mocked.setNotificationChannelAsync).toHaveBeenCalled();
    expect(mocked.requestPermissionsAsync).toHaveBeenCalled();
    mocked.getPermissionsAsync.mockResolvedValueOnce({ granted: false, status: 'denied', canAskAgain: false } as never);
    expect(await getNotificationPermission()).toBe('blocked');
    expect(await canScheduleExactAlarms()).toBe(false);
    // Not declared in the manifest: nothing the user can grant, so no prompt is offered.
    mocked.getExactAlarmPermissionsAsync.mockResolvedValueOnce({ granted: false, canAskAgain: false } as never);
    expect(await canScheduleExactAlarms()).toBe(true);
  });
});

describe('syncNotifications', () => {
  it('schedules a date trigger on the right channel with the encoded id', () => {
    const [n] = planNotifications(input({ now: NOW }));
    const req = requestFor(n);
    expect(req.identifier).toBe(osIdFor(n));
    expect(req.trigger).toMatchObject({ type: 'date', channelId: CHANNEL_IDS[n.channel] });
    expect(req.content).toMatchObject({ title: n.title, body: n.body, data: n.data });
  });

  it('schedules the plan, then does nothing when nothing changed', async () => {
    const plan = planNotifications(input({ now: NOW }));
    const first = await syncNotifications(plan, [], { now: NOW });
    expect(first).toMatchObject({ scheduled: plan.length, cancelled: 0, failed: 0 });
    expect(mockPending.size).toBe(plan.length);
    jest.clearAllMocks();
    const second = await syncNotifications(plan, first.records, { now: NOW });
    expect(second).toMatchObject({ scheduled: 0, cancelled: 0, failed: 0 });
    expect(second.records).toEqual(first.records);
    expect(mocked.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('keeps going when one notification fails to schedule', async () => {
    const plan = planNotifications(input({ now: NOW }));
    mocked.scheduleNotificationAsync.mockRejectedValueOnce(new Error('boom'));
    const result = await syncNotifications(plan, [], { now: NOW });
    expect(result.failed).toBe(1);
    expect(result.records).toHaveLength(plan.length - 1);
  });

  it('serialises concurrent syncs', async () => {
    const plan = planNotifications(input({ now: NOW }));
    const [a, b] = await Promise.all([syncNotifications(plan, [], { now: NOW }), syncNotifications(plan, [], { now: NOW })]);
    expect(a.scheduled).toBe(plan.length);
    // The second sees the first one's mockPending ids and adopts them.
    expect(b.scheduled).toBe(0);
    expect(mockPending.size).toBe(plan.length);
  });

  it('cancels only our own notifications', async () => {
    mockPending.set('other-app', {});
    await syncNotifications(planNotifications(input({ now: NOW })), [], { now: NOW });
    expect(await cancelAllNotifications()).toEqual([]);
    expect([...mockPending.keys()]).toEqual(['other-app']);
  });
});

describe('background refresh', () => {
  const settings = {
    language: 'en' as const,
    hijriOffset: 0,
    notifications: prefs(),
    calcMethod: 'MoonsightingCommittee' as const,
    asrMethod: 'standard' as const,
    highLatRule: 'recommended' as const,
    prayerAdjustments: null,
    lat: london.latitude,
    lng: london.longitude,
  };

  it('defines the task once and runs the refresh through the source', async () => {
    let saved: unknown[] = [];
    const source = {
      load: jest.fn(async () => ({ snapshot: { settings, habits: [salah], logs: [], excused: [] }, scheduled: [] })),
      save: jest.fn(async (records: unknown[]) => {
        saved = records;
      }),
    };
    defineNotificationRefreshTask(source);
    defineNotificationRefreshTask(source);
    const tasks = (TaskManager as unknown as { __tasks: Map<string, () => Promise<unknown>> }).__tasks;
    expect([...tasks.keys()]).toEqual([NOTIFICATION_REFRESH_TASK]);
    const result = await tasks.get(NOTIFICATION_REFRESH_TASK)!();
    expect(result).toBe(BackgroundTask.BackgroundTaskResult.Success);
    expect(source.save).toHaveBeenCalledTimes(1);
    expect(saved.length).toBeGreaterThan(0);
  });

  it('skips when there is no data or no permission', async () => {
    const empty = { load: jest.fn(async () => null), save: jest.fn(async () => undefined) };
    expect(await refreshNotifications({ source: empty })).toBeNull();
    const source = {
      load: jest.fn(async () => ({ snapshot: { settings, habits: [], logs: [], excused: [] }, scheduled: [] })),
      save: jest.fn(async () => undefined),
    };
    mocked.getPermissionsAsync.mockResolvedValueOnce({ granted: false, status: 'denied', canAskAgain: true } as never);
    expect(await refreshNotifications({ source, now: NOW })).toBeNull();
    expect(source.save).not.toHaveBeenCalled();
  });

  it('registers the periodic task when background work is available', async () => {
    expect(await registerNotificationRefreshTask()).toBe(true);
    expect(BackgroundTask.registerTaskAsync).toHaveBeenCalledWith(NOTIFICATION_REFRESH_TASK, { minimumInterval: 360 });
    (BackgroundTask.getStatusAsync as jest.Mock).mockResolvedValueOnce(1);
    expect(await registerNotificationRefreshTask()).toBe(false);
  });
});
