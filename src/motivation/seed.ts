/**
 * Deterministic variety: the same date and situation always give the same
 * line (so a line doesn't change every time the screen re-renders), while
 * different days rotate through the variants.
 */

/** 32-bit FNV-1a hash of a string. */
export function hashString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Picks one item from a non-empty list, seeded by the given parts. */
export function pickSeeded<T>(items: readonly T[], ...seedParts: (string | number)[]): { item: T; index: number } {
  if (items.length === 0) throw new Error('pickSeeded: empty list');
  const index = hashString(seedParts.join('|')) % items.length;
  return { item: items[index], index };
}
