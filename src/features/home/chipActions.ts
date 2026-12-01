/**
 * Pure interaction rules for habit chips on the jar screen.
 *
 * One tap always logs (good: done/one unit; bad: the Resisted or Slipped
 * button). Long-press undoes today's latest log when there is one, exactly
 * as the plan says. When there is nothing to undo, long-press opens a small
 * sheet with the niyyah and, for good habits, "I intended but missed", so
 * the one-tap path never gains a step.
 */

export interface ChipLike {
  habit: { id: string; kind: 'good' | 'bad'; niyyah?: string | null };
  met: boolean;
  intended: boolean;
  canUndo: boolean;
  units: number;
  slipped: number;
  unrepentedSlipLogIds: readonly string[];
}

export type LongPressAction = 'undo' | 'sheet';

export function longPressAction(chip: ChipLike): LongPressAction {
  return chip.canUndo ? 'undo' : 'sheet';
}

/** "I intended but missed": good habits with nothing logged today. */
export function canMarkIntended(chip: ChipLike): boolean {
  return chip.habit.kind === 'good' && !chip.met && !chip.intended && chip.units === 0;
}

export interface ChipSheetOptions {
  intended: boolean;
  niyyah: string | null;
}

/** What the chip's long-press sheet offers. */
export function chipSheetOptions(chip: ChipLike): ChipSheetOptions {
  const niyyah = chip.habit.niyyah?.trim() ? chip.habit.niyyah.trim() : null;
  return { intended: canMarkIntended(chip), niyyah };
}

/** The slip a "Make tawbah" link on this chip opens: the newest unrepented one. */
export function tawbahTarget(chip: Pick<ChipLike, 'unrepentedSlipLogIds'>): string | null {
  const ids = chip.unrepentedSlipLogIds;
  return ids.length > 0 ? ids[ids.length - 1] : null;
}

/** The mercy card shown inline after a slip, until tawbah, undo or dismissal. */
export interface AfterSlip {
  habitId: string;
  logId: string;
  /** The date the slip was logged; the card never carries over to another day. */
  date: string;
}

/** Whether the after-slip card should still show under this chip. */
export function afterSlipVisible(
  afterSlip: AfterSlip | null,
  chip: Pick<ChipLike, 'habit' | 'unrepentedSlipLogIds'>,
  today: string,
): boolean {
  if (!afterSlip) return false;
  if (afterSlip.habitId !== chip.habit.id || afterSlip.date !== today) return false;
  return chip.unrepentedSlipLogIds.includes(afterSlip.logId);
}

/** Route for the tawbah sheet of a slipped log. */
export function tawbahHref(logId: string): string {
  return `/tawbah/${encodeURIComponent(logId)}`;
}
