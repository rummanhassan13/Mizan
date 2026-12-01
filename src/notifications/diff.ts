import type { PlannedNotification, ScheduledEntry } from './types';

/**
 * Pure diffing between a plan and what is already scheduled. Each OS
 * notification id encodes the plan key and a fingerprint of its content
 * (`mizan#<key>#<fingerprint>`), so an unchanged notification keeps its id
 * and is left alone, while a changed one gets a new id and is replaced.
 */

export const OS_ID_PREFIX = 'mizan#';

/** 32-bit FNV-1a hash, base-36. Small, fast, deterministic. */
export function fingerprint(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/** The OS identifier for a planned notification. Same content, same id. */
export function osIdFor(n: PlannedNotification): string {
  const fp = fingerprint(JSON.stringify([n.fireAt, n.channel, n.title, n.body, n.data]));
  return `${OS_ID_PREFIX}${n.key}#${fp}`;
}

/** The plan key inside an OS id made by `osIdFor`, or null for ids that are not ours. */
export function keyFromOsId(osId: string): string | null {
  if (!osId.startsWith(OS_ID_PREFIX)) return null;
  const rest = osId.slice(OS_ID_PREFIX.length);
  const cut = rest.lastIndexOf('#');
  return cut > 0 ? rest.slice(0, cut) : null;
}

/** The record to persist for a notification once the OS has accepted it. */
export function entryFor(n: PlannedNotification): ScheduledEntry {
  return { osId: osIdFor(n), kind: n.kind, ref: n.ref, fireAt: n.fireAt };
}

export interface ScheduleDiff {
  /** Planned notifications that need scheduling (new or changed). */
  toSchedule: PlannedNotification[];
  /** OS ids to cancel: changed, no longer planned, or our own orphans. */
  toCancel: string[];
  /** Records that stay as they are. */
  keep: ScheduledEntry[];
}

/**
 * Works out what to schedule and cancel.
 * - `scheduled` is the caller's persisted record of what it scheduled.
 * - `pendingIds`, when given, is what the OS reports as still pending. It
 *   catches notifications the OS dropped (e.g. after a reboot on some
 *   devices) and our own ids the records lost track of.
 * Records whose time has passed are dropped quietly: they were delivered.
 */
export function diffSchedule(
  plan: readonly PlannedNotification[],
  scheduled: readonly ScheduledEntry[],
  options: { now: Date; pendingIds?: ReadonlySet<string> },
): ScheduleDiff {
  const nowMs = options.now.getTime();
  const pending = options.pendingIds;
  const wanted = new Map(plan.map((n) => [osIdFor(n), n]));
  const keep: ScheduledEntry[] = [];
  const keptIds = new Set<string>();
  const toCancel = new Set<string>();

  for (const entry of scheduled) {
    const isPending = pending ? pending.has(entry.osId) : Date.parse(entry.fireAt) > nowMs;
    if (wanted.has(entry.osId) && isPending && !keptIds.has(entry.osId)) {
      keep.push(entry);
      keptIds.add(entry.osId);
    } else if (isPending) {
      toCancel.add(entry.osId);
    }
  }
  if (pending) {
    for (const id of pending) {
      if (keyFromOsId(id) !== null && !keptIds.has(id) && !wanted.has(id)) toCancel.add(id);
      // Ours, wanted, pending, but missing from the records: adopt it.
      if (wanted.has(id) && !keptIds.has(id)) {
        keep.push(entryFor(wanted.get(id)!));
        keptIds.add(id);
      }
    }
  }
  const toSchedule = [...wanted.entries()].filter(([id]) => !keptIds.has(id)).map(([, n]) => n);
  return { toSchedule, toCancel: [...toCancel], keep };
}
