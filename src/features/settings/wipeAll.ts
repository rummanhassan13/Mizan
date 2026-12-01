import { changeLanguage } from '../../i18n';
import { cancelAllNotifications, unregisterNotificationRefreshTask } from '../../notifications';
import { deleteEverything as deleteSecurityData } from '../../security/wipe';
import { getMizanStore } from '../../store';

/**
 * Wipes the app's data but not the security keys: cancels this app's
 * notifications and the background refresh (before the table listing them is
 * wiped), then the store's database. Pass this to <LockGate onDeleteEverything>,
 * which removes the security keys itself.
 */
export async function deleteAppData(): Promise<void> {
  try {
    await cancelAllNotifications();
  } catch {
    // Keep going: data removal matters more than a stray reminder.
  }
  try {
    await unregisterNotificationRefreshTask();
  } catch {
    // Not registered.
  }
  getMizanStore().getState().deleteEverything();
  try {
    await changeLanguage(getMizanStore().getState().settings.language);
  } catch {
    // The language resets with the app on next launch anyway.
  }
}

/** "Delete everything": the app's data and every key the security module owns. */
export async function deleteAllData(): Promise<void> {
  await deleteAppData();
  await deleteSecurityData();
}
