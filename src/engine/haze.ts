import { addDays } from './dates';
import type { LocalDate, Log } from './types';

export const HAZE_WINDOW_DAYS = 7;
export const HAZE_MAX = 5;

/**
 * Haze on the glass, 0 (clear) to 5. Each unrepented slip from the last
 * seven days adds one step; tawbah on a slip, or the slip ageing out of the
 * week, clears it. There is no score, only how clear the glass looks.
 */
export function hazeLevel(logs: readonly Log[], today: LocalDate): number {
  const from = addDays(today, -(HAZE_WINDOW_DAYS - 1));
  const n = logs.filter(
    (l) =>
      l.type === 'slipped' &&
      !l.undoneAt &&
      !l.repentedAt &&
      l.localDate >= from &&
      l.localDate <= today,
  ).length;
  return Math.min(HAZE_MAX, n);
}
