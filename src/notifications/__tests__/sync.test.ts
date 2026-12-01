jest.mock('../background', () => ({ refreshNotifications: jest.fn(() => Promise.resolve(null)) }));

import { cancelPendingNotificationRefresh, refreshNotificationsNow, requestNotificationRefresh } from '../sync';

const background = jest.requireMock('../background') as { refreshNotifications: jest.Mock };

beforeEach(() => {
  jest.useFakeTimers();
  background.refreshNotifications.mockReset();
  background.refreshNotifications.mockImplementation(() => Promise.resolve(null));
  cancelPendingNotificationRefresh();
});
afterEach(() => jest.useRealTimers());

const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

describe('requestNotificationRefresh', () => {
  it('collapses a burst of calls into one refresh after the quiet period', async () => {
    requestNotificationRefresh();
    requestNotificationRefresh();
    jest.advanceTimersByTime(1000);
    requestNotificationRefresh();
    jest.advanceTimersByTime(1499);
    expect(background.refreshNotifications).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(background.refreshNotifications).toHaveBeenCalledTimes(1);
    await flush();
  });

  it('never throws, even before the refresh source is set', async () => {
    background.refreshNotifications.mockImplementation(() => {
      throw new Error('Notification refresh source not set');
    });
    expect(() => refreshNotificationsNow()).not.toThrow();
    background.refreshNotifications.mockImplementation(() => Promise.reject(new Error('denied')));
    refreshNotificationsNow();
    await flush();
    requestNotificationRefresh(0);
    jest.advanceTimersByTime(0);
    await flush();
    expect(background.refreshNotifications).toHaveBeenCalledTimes(3);
  });

  it('runs once more after an in-flight refresh instead of overlapping it', async () => {
    let finish: () => void = () => undefined;
    background.refreshNotifications.mockImplementationOnce(
      () => new Promise<null>((resolve) => (finish = () => resolve(null))),
    );
    refreshNotificationsNow();
    refreshNotificationsNow();
    refreshNotificationsNow();
    expect(background.refreshNotifications).toHaveBeenCalledTimes(1);
    finish();
    await flush();
    expect(background.refreshNotifications).toHaveBeenCalledTimes(2);
    await flush();
  });
});
