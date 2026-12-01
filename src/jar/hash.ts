/**
 * Deterministic hashing so the jar looks the same for the same inputs:
 * spawn offsets, packing tie-breaks and sound variants all derive from ids.
 */

/** 32-bit FNV-1a hash of a string. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** A stable pseudo-random number in [0, 1) for an id (and optional salt). */
export function hashUnit(id: string, salt = ''): number {
  return hashString(salt ? `${id}#${salt}` : id) / 0x100000000;
}
