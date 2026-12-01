import { indexLogs } from './days';
import { expectedDays } from './streaks';
import type {
  CategoryKey,
  ExcusedPeriod,
  Habit,
  HijriLookup,
  LocalDate,
  Log,
  Marble,
  MarbleKind,
  Period,
} from './types';

export interface MonthSummary {
  periodKey: string;
  /** Marbles that reflect effort (good, intended, resisted, tawbah, gold, moon), by category. */
  byCategory: Record<CategoryKey, number>;
  byKind: Record<MarbleKind, number>;
  /** Habit with the highest share of expected days met (ties go to more days met). */
  bestHabitId: string | null;
  resisted: number;
  tawbah: number;
  fill: number;
}

const EMPTY_CATEGORIES: Record<CategoryKey, number> = {
  huquq_allah: 0,
  huquq_ibad: 0,
  body: 0,
  ilm: 0,
};

const EMPTY_KINDS: Record<MarbleKind, number> = {
  good: 0,
  intended: 0,
  resisted: 0,
  slipped: 0,
  tawbah: 0,
  gold: 0,
  moon: 0,
};

/**
 * Month review data. Stored as the sealed jar's summary JSON.
 * Slipped counts are kept for the user's own muhasabah and never shared.
 */
export function summarise(args: {
  period: Period;
  marbles: readonly Marble[];
  fill: number;
  habits: readonly Habit[];
  logs: readonly Log[];
  excused: readonly ExcusedPeriod[];
  today: LocalDate;
  hijri: HijriLookup;
}): MonthSummary {
  const byCategory = { ...EMPTY_CATEGORIES };
  const byKind = { ...EMPTY_KINDS };
  for (const m of args.marbles) {
    byKind[m.kind] += 1;
    if (m.kind !== 'slipped') byCategory[m.categoryKey] += 1;
  }

  const index = indexLogs(args.logs);
  const days = args.period.days.filter((d) => d <= args.today);
  let best: { id: string; ratio: number; met: number } | null = null;
  for (const h of args.habits) {
    const { expected, met } = expectedDays(h, days, index, args.excused, args.hijri);
    if (expected.length === 0 || met.length === 0) continue;
    const ratio = met.length / expected.length;
    if (!best || ratio > best.ratio || (ratio === best.ratio && met.length > best.met)) {
      best = { id: h.id, ratio, met: met.length };
    }
  }

  return {
    periodKey: args.period.key,
    byCategory,
    byKind,
    bestHabitId: best?.id ?? null,
    resisted: byKind.resisted,
    tawbah: byKind.tawbah,
    fill: args.fill,
  };
}

/** Open jars whose month has ended and should be sealed on this open. */
export function jarsToSeal(openPeriodKeys: readonly string[], currentKey: string): string[] {
  return openPeriodKeys.filter((k) => k < currentKey).sort();
}
