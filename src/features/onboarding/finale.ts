/** The parts of a habit chip the onboarding finale sorts by (the store's HabitChip fits). */
export interface FinaleChipLike {
  habit: { kind: 'good' | 'bad'; archivedOn?: string | null };
  scheduled: boolean;
  excused: boolean;
}

/**
 * The chips the last onboarding screen offers for the first marble. Every
 * active habit can be logged today: bad habits (always due) drop a crystal
 * marble on "Resisted", and good habits not scheduled today still log.
 * Habits due today come first, then the rest; excused habits are left out
 * (they are paused). Pure, and stable within each group.
 */
export function finaleChips<C extends FinaleChipLike>(chips: readonly C[]): C[] {
  const rank = (c: C) => (c.scheduled ? 0 : 1);
  return chips
    .filter((c) => !c.excused && !c.habit.archivedOn)
    .map((c, i) => ({ c, i }))
    .sort((a, b) => rank(a.c) - rank(b.c) || a.i - b.i)
    .map(({ c }) => c);
}
