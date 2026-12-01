import type { RamadanCountdown } from '../../calendar/hijri';

/**
 * Pure logic for the jar header: the Ramadan chip and the live prayer
 * countdown's tick timing.
 */

/** The quiet countdown chip appears this many days before the expected start. */
export const RAMADAN_CHIP_WINDOW_DAYS = 90;
/** The "Confirm first day" action is offered on the first days of Ramadan by calculation. */
export const RAMADAN_CONFIRM_DAYS = 3;

export type RamadanChip =
  | { kind: 'hidden' }
  /** Counting down: "N days to Ramadan", always labelled "expected". */
  | { kind: 'countdown'; days: number; prominent: boolean; expected: true }
  /** Calculated first day of Ramadan, not yet confirmed: "expected to begin today". */
  | { kind: 'today'; prominent: true; expected: true; offerConfirm: boolean }
  /** "Ramadan, day N"; "expected" until the user confirms the first day. */
  | { kind: 'day'; day: number; prominent: true; expected: boolean; offerConfirm: boolean };

export interface RamadanChipInput {
  countdown: RamadanCountdown;
  /** The user already confirmed the first day of this Ramadan (this Hijri year). */
  confirmed: boolean;
  /** The confirm prompt was put off today ("Not here yet"). */
  dismissedToday: boolean;
  windowDays?: number;
}

/** What the Ramadan chip shows today. */
export function ramadanChip(input: RamadanChipInput): RamadanChip {
  const { countdown: rc, confirmed, dismissedToday } = input;
  const window = input.windowDays ?? RAMADAN_CHIP_WINDOW_DAYS;
  if (rc.inRamadan && rc.dayOfRamadan != null) {
    const offerConfirm = !confirmed && !dismissedToday && rc.dayOfRamadan <= RAMADAN_CONFIRM_DAYS;
    if (rc.dayOfRamadan === 1 && !confirmed) {
      return { kind: 'today', prominent: true, expected: true, offerConfirm };
    }
    return { kind: 'day', day: rc.dayOfRamadan, prominent: true, expected: !confirmed, offerConfirm };
  }
  if (rc.daysUntil > 0 && (rc.daysUntil <= window || rc.prominent)) {
    return { kind: 'countdown', days: rc.daysUntil, prominent: rc.prominent, expected: true };
  }
  return { kind: 'hidden' };
}

export { isFriday, nextTickDelay } from '../common';
