import { createMemoryRepository } from '../../db/memoryRepo';
import { makeTestStore, onboarded } from '../../store/__tests__/helpers';
import { routeForNotification } from '../notificationRoutes';

// jest.mock calls are hoisted above the imports by babel-jest.
const mockRepo = createMemoryRepository();
let mockStore: ReturnType<typeof makeTestStore>['store'] | null = null;

jest.mock('../../db/client', () => ({ getRepository: () => mockRepo }));
jest.mock('../../store/runtime', () => ({
  initMizanStore: () => mockStore,
  getMizanStore: () => mockStore,
}));
jest.mock('../../notifications', () => ({
  configureForegroundNotifications: jest.fn(),
  defineNotificationRefreshTask: jest.fn(),
  requestNotificationRefresh: jest.fn(),
}));

import { setupNotifications, storeNotificationSource, watchStoreForReminders } from '../notifications';

const notifications = jest.requireMock('../../notifications') as {
  configureForegroundNotifications: jest.Mock;
  defineNotificationRefreshTask: jest.Mock;
  requestNotificationRefresh: jest.Mock;
};

beforeEach(() => {
  notifications.requestNotificationRefresh.mockClear();
});

describe('routeForNotification', () => {
  it('sends prayer, heads-up and check-in taps to the prayer tab', () => {
    expect(routeForNotification({ kind: 'prayer' })).toBe('/prayer');
    expect(routeForNotification({ kind: 'headsUp' })).toBe('/prayer');
    expect(routeForNotification({ kind: 'checkIn', ref: 'asr' })).toBe('/prayer');
  });
  it('sends habit and seasonal taps to the jar', () => {
    expect(routeForNotification({ kind: 'habit', habitId: 'h1' })).toBe('/');
    expect(routeForNotification({ kind: 'sunnah' })).toBe('/');
    expect(routeForNotification({ kind: 'ramadan' })).toBe('/');
  });
  it('ignores anything else', () => {
    expect(routeForNotification(null)).toBeNull();
    expect(routeForNotification('prayer')).toBeNull();
    expect(routeForNotification({ kind: 'other' })).toBeNull();
  });
});

describe('setupNotifications', () => {
  it('defines the background task once, with the store-backed source', () => {
    setupNotifications();
    setupNotifications();
    expect(notifications.defineNotificationRefreshTask).toHaveBeenCalledTimes(1);
    expect(notifications.defineNotificationRefreshTask).toHaveBeenCalledWith(storeNotificationSource);
    expect(notifications.configureForegroundNotifications).toHaveBeenCalledTimes(1);
  });
});

describe('storeNotificationSource', () => {
  it('skips planning before onboarding', async () => {
    mockStore = makeTestStore().store;
    expect(await storeNotificationSource.load()).toBeNull();
  });

  it("loads settings, habits, today's logs and the saved schedule, and saves records", async () => {
    const t = onboarded(['salah', 'water']);
    mockStore = t.store;
    const water = t.store.getState().habits.find((h) => h.presetKey === 'water')!;
    t.store.getState().logDone(water.id);
    t.setNow('2026-12-02');
    t.store.getState().logDone(water.id);

    const record = { osId: 'mizan:habit:x', kind: 'habit', ref: water.id, fireAt: '2026-12-02T18:00:00.000Z' };
    await storeNotificationSource.save([record]);
    const data = await storeNotificationSource.load();
    expect(data).not.toBeNull();
    // The clock moved on: load refreshes the store's date first.
    expect(t.store.getState().today).toBe('2026-12-02');
    expect(data!.snapshot.settings.language).toBe('en');
    expect(data!.snapshot.habits).toHaveLength(2);
    expect(data!.snapshot.logs.map((l) => l.localDate)).toEqual(['2026-12-02']);
    expect(data!.scheduled).toEqual([record]);
  });
});

describe('watchStoreForReminders', () => {
  it('re-plans when habits, logs, settings or excused periods change, and not otherwise', () => {
    const t = onboarded(['water']);
    const stop = watchStoreForReminders(t.store);
    const s = () => t.store.getState();
    const water = s().habits[0];

    s().acknowledgeSealed();
    expect(notifications.requestNotificationRefresh).not.toHaveBeenCalled();

    s().logDone(water.id);
    s().setSettings({ sounds: false });
    s().startExcused({ scope: 'salah_fasting' });
    s().addHabit({ name: 'Walk', categoryKey: 'body', kind: 'good' });
    expect(notifications.requestNotificationRefresh).toHaveBeenCalledTimes(4);

    stop();
    s().logDone(water.id);
    expect(notifications.requestNotificationRefresh).toHaveBeenCalledTimes(4);
  });
});
