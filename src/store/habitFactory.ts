import { ACTIVE_HABIT_SOFT_CAP, type PresetHabit } from '../data/presets';
import { addDays } from '../engine/dates';
import type { CategoryKey, HabitRules, LocalDate, PastRules, Schedule } from '../engine/types';
import { isClockTime } from '../db/settings';
import type { HabitPatch, HabitRecord, HabitReminder, HabitUpdate } from '../db/types';
import { PRAYERS } from '../prayer/times';
import { nextFreeShade } from '../theme/palette';
import type { NewHabitInput } from './types';

/**
 * Pure rules for building and editing habit records, so every path
 * (onboarding, editor, import) produces habits the engine can trust.
 */

/** Why a habit write was refused; screens show their own translated text per code. */
export type HabitValidationCode = 'name_required' | 'no_days' | 'kind_locked' | 'count_min';

/** `message` is English, for logs; UI should translate `code`. */
export class HabitValidationError extends Error {
  readonly code: HabitValidationCode;
  constructor(message: string, code: HabitValidationCode) {
    super(message);
    this.name = 'HabitValidationError';
    this.code = code;
  }
}

/** Habits that exist from today on: not archived and already created. */
export function isListedActive(h: HabitRecord): boolean {
  return h.archivedOn == null;
}

export function activeHabitCount(habits: readonly HabitRecord[]): number {
  return habits.filter(isListedActive).length;
}

export function isOverSoftCap(activeCount: number): boolean {
  return activeCount > ACTIVE_HABIT_SOFT_CAP;
}

/** First shade in the category's family not used by another active habit. */
export function freeShade(habits: readonly HabitRecord[], category: CategoryKey, exceptId?: string): number {
  const used = habits
    .filter((h) => isListedActive(h) && h.categoryKey === category && h.id !== exceptId)
    .map((h) => h.shade);
  return nextFreeShade(category, used);
}

function cleanReminders(reminders: readonly HabitReminder[] | undefined): HabitReminder[] {
  const out: HabitReminder[] = [];
  for (const r of reminders ?? []) {
    if (r.kind === 'clock' && isClockTime(r.time)) out.push({ kind: 'clock', time: r.time });
    if (r.kind === 'prayer' && PRAYERS.includes(r.prayer)) {
      out.push({ kind: 'prayer', prayer: r.prayer, offsetMin: Math.round(Number(r.offsetMin) || 0) });
    }
  }
  return out;
}

function cleanSchedule(schedule: Schedule | undefined): Schedule {
  if (!schedule) return { type: 'daily' };
  if (schedule.type === 'weekdays') {
    const days = [...new Set(schedule.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b);
    if (days.length === 0) throw new HabitValidationError('Choose at least one day.', 'no_days');
    return days.length === 7 ? { type: 'daily' } : { type: 'weekdays', days };
  }
  return schedule;
}

/**
 * Enforces the habit invariants: a non-empty name, a whole target of at
 * least 1, valid reminders, and bad habits as simple daily watches
 * (target 1, no per-unit marbles).
 */
export function normaliseHabit(h: HabitRecord): HabitRecord {
  const name = h.name.trim();
  if (!name) throw new HabitValidationError('A habit needs a name.', 'name_required');
  const bad = h.kind === 'bad';
  const next: HabitRecord = {
    ...h,
    name,
    niyyah: (h.niyyah ?? '').trim(),
    schedule: bad ? { type: 'daily' } : cleanSchedule(h.schedule),
    targetCount: bad ? 1 : Math.max(1, Math.round(Number(h.targetCount) || 1)),
    marblePerUnit: bad ? false : Boolean(h.marblePerUnit),
    unit: bad ? null : h.unit?.trim() || null,
    reminders: cleanReminders(h.reminders),
    shade: Math.max(0, Math.round(h.shade)),
  };
  if (!next.excuseGroup) delete next.excuseGroup;
  if (next.season !== 'ramadan') delete next.season;
  if (!next.pastRules?.length) delete next.pastRules;
  if (!next.pauses?.length) delete next.pauses;
  return next;
}

export interface BuildContext {
  id: string;
  today: LocalDate;
  nowIso: string;
  existing: readonly HabitRecord[];
}

/** A new habit record from editor or onboarding input, placed after every existing habit. */
export function buildHabit(input: NewHabitInput, ctx: BuildContext): HabitRecord {
  const sort = ctx.existing.reduce((m, h) => Math.max(m, h.sort + 1), 0);
  const record: HabitRecord = {
    id: ctx.id,
    categoryKey: input.categoryKey,
    kind: input.kind,
    name: input.name,
    niyyah: input.niyyah ?? '',
    schedule: input.schedule ?? { type: 'daily' },
    targetCount: input.targetCount ?? 1,
    unit: input.unit ?? null,
    marblePerUnit: input.marblePerUnit ?? false,
    shade: input.shade ?? freeShade(ctx.existing, input.categoryKey),
    reminders: input.reminders ?? [],
    isPreset: Boolean(input.presetKey),
    presetKey: input.presetKey ?? null,
    createdOn: ctx.today,
    archivedOn: null,
    sort,
    createdAt: ctx.nowIso,
    updatedAt: ctx.nowIso,
  };
  if (input.excuseGroup) record.excuseGroup = input.excuseGroup;
  if (input.season) record.season = input.season;
  return normaliseHabit(record);
}

/** Editor input for a preset (names are English source strings; the UI translates). */
export function presetInput(p: PresetHabit): NewHabitInput {
  return {
    name: p.name,
    categoryKey: p.categoryKey,
    kind: p.kind,
    schedule: p.schedule,
    targetCount: p.targetCount,
    unit: p.unit ?? null,
    marblePerUnit: p.marblePerUnit,
    excuseGroup: p.excuseGroup,
    season: p.season,
    presetKey: p.key,
  };
}

const sameRules = (a: HabitRules, b: HabitRules) =>
  JSON.stringify(a.schedule) === JSON.stringify(b.schedule) &&
  (a.targetCount ?? 1) === (b.targetCount ?? 1) &&
  Boolean(a.marblePerUnit) === Boolean(b.marblePerUnit);

/**
 * The habit's rule history after an edit made on `today`. New rules apply
 * from today; every earlier day keeps the rules it had, so past marbles,
 * their ids, streaks and reviews never change. Several edits on one day
 * keep a single entry, and editing back to yesterday's rules removes it.
 */
export function rulesHistory(current: HabitRecord, next: HabitRules, today: LocalDate): PastRules[] | undefined {
  const prior = current.pastRules ?? [];
  if (sameRules(current, next) || current.createdOn >= today) return prior.length ? prior : undefined;
  const yesterday = addDays(today, -1);
  const last = prior[prior.length - 1];
  if (last && last.until >= yesterday) {
    // Already edited today: the entry holds the rules before today's first edit.
    const kept = sameRules(last, next) ? prior.slice(0, -1) : prior;
    return kept.length ? kept : undefined;
  }
  const entry: PastRules = {
    until: yesterday,
    schedule: current.schedule,
    targetCount: current.targetCount,
    marblePerUnit: current.marblePerUnit,
  };
  return [...prior, entry];
}

/**
 * Applies an editor patch made on `ctx.today`. `kind` may only change while
 * the habit has no logs, because a good habit's logs mean nothing to a bad
 * one (and back). Schedule, target and marble-per-unit changes apply from
 * today on; earlier days keep their rules (see `rulesHistory`). Moving to
 * another category picks a free shade there unless one is given. History
 * and season are the store's to manage, so the patch can't set them.
 */
export function applyHabitPatch(
  current: HabitRecord,
  patch: HabitPatch,
  ctx: { hasLogs: boolean; habits: readonly HabitRecord[]; today: LocalDate },
): HabitUpdate {
  if (patch.kind && patch.kind !== current.kind && ctx.hasLogs) {
    throw new HabitValidationError('A habit with history cannot switch between good and bad.', 'kind_locked');
  }
  const merged: HabitRecord = { ...current, ...patch };
  if ('excuseGroup' in patch && !patch.excuseGroup) delete merged.excuseGroup;
  if (patch.categoryKey && patch.categoryKey !== current.categoryKey && patch.shade === undefined) {
    merged.shade = freeShade(ctx.habits, patch.categoryKey, current.id);
  }
  const n = normaliseHabit(merged);
  const out: HabitUpdate = {
    name: n.name,
    niyyah: n.niyyah,
    categoryKey: n.categoryKey,
    kind: n.kind,
    schedule: n.schedule,
    targetCount: n.targetCount,
    unit: n.unit,
    marblePerUnit: n.marblePerUnit,
    excuseGroup: n.excuseGroup,
    shade: n.shade,
    reminders: n.reminders,
    sort: n.sort,
    archivedOn: n.archivedOn,
    pastRules: rulesHistory(current, n, ctx.today),
  };
  return out;
}
