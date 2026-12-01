import * as Haptics from 'expo-haptics';
import { useReducedMotion as useSystemReducedMotionRea } from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeProvider';

/** A light selection tick, only when the user's haptics setting is on. Never throws. */
export function tapHaptic(enabled: boolean): void {
  if (!enabled) return;
  Haptics.selectionAsync().catch(() => undefined);
}

/** A firmer tap (marble drop, confirm). Never throws. */
export function impactHaptic(enabled: boolean): void {
  if (!enabled) return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}

/**
 * True when motion should be minimised: an explicit prop wins, otherwise the
 * app setting (via ThemeProvider) or the system "remove animations" switch.
 */
export function useReducedMotionPref(override?: boolean): boolean {
  const theme = useTheme();
  const system = useSystemReducedMotionRea();
  return override ?? (theme.reducedMotion || system);
}
