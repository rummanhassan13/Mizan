import { AppState } from 'react-native';
import { beginAppSuspension } from './lockController';

/** How long to wait for the app to leave the screen before giving up. */
const LEAVE_WAIT_MS = 10_000;

/**
 * Call right before Mizan itself opens another app or system screen (share
 * sheet, browser, system settings) whose promise does not wait for the user
 * to come back. The app lock then treats the trip as Mizan's own doing
 * (within SUSPENDED_GRACE_MS) instead of starting the lock clock.
 *
 * The suspension only needs to be active when the app goes to the
 * background (that is when the lock gate records it), so it ends just after
 * that, or after a short wait if the app never left.
 */
export function leavingForExternalScreen(): void {
  const end = beginAppSuspension();
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    clearTimeout(fallback);
    sub.remove();
    end();
  };
  const sub = AppState.addEventListener('change', (status) => {
    // Let the lock gate's own listener see the suspension first.
    if (status === 'background') setTimeout(finish, 0);
  });
  const fallback = setTimeout(finish, LEAVE_WAIT_MS);
}

/** Runs `open` (Linking.openURL, Share.share…) as an external trip; never throws. */
export async function openExternal<T>(open: () => Promise<T>): Promise<T | undefined> {
  leavingForExternalScreen();
  try {
    return await open();
  } catch {
    return undefined;
  }
}
