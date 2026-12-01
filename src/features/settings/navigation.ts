import { router } from 'expo-router';

/** Back to wherever the user came from, or the settings tab when opened directly. */
export function goBackToSettings(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/settings');
}
