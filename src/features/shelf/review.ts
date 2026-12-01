import type { MonthSummary } from '../../engine/summary';
import type { CategoryKey, Marble, MarbleKind } from '../../engine/types';
import { parsePeriodKey } from './layout';
import { CATEGORY_ORDER } from '../common';

/**
 * Pure helpers for the month review: category bars, the private slip line,
 * the calm line and a few gentle numbers. No hasanat, no scores, no claims
 * about acceptance: the jar is a mirror for muhasabah.
 */

export { CATEGORY_ORDER };

/** A valid route param for /review/[periodKey]: `YYYY-MM` with month 01–12. */
export function reviewKeyParam(raw: string | string[] | undefined): string | null {
  const key = Array.isArray(raw) ? raw[0] : raw;
  if (typeof key !== 'string') return null;
  return parsePeriodKey(key) ? key : null;
}

export interface CategoryBar {
  key: CategoryKey;
  count: number;
  /** count / the largest count, 0..1 (for the bar length). */
  ratio: number;
}

/** Effort marbles per category (slips are never counted here), fixed order, empty categories left out. */
export function categoryBars(byCategory: Readonly<Record<CategoryKey, number>>): CategoryBar[] {
  const max = Math.max(0, ...CATEGORY_ORDER.map((k) => byCategory[k] ?? 0));
  if (max === 0) return [];
  return CATEGORY_ORDER.filter((k) => (byCategory[k] ?? 0) > 0).map((key) => ({
    key,
    count: byCategory[key],
    ratio: byCategory[key] / max,
  }));
}

export interface SlipNote {
  /** Every slip this month, repented or not. */
  total: number;
  /** Turned to pearls through tawbah. */
  pearls: number;
  /** Still ember. */
  open: number;
}

/** The private slip line's numbers, or null when there were no slips. */
export function slipNote(byKind: Readonly<Record<MarbleKind, number>>): SlipNote | null {
  const open = byKind.slipped ?? 0;
  const pearls = byKind.tawbah ?? 0;
  const total = open + pearls;
  return total > 0 ? { total, pearls, open } : null;
}

/** Log ids of slips in this jar still without tawbah, oldest first. */
export function openSlipLogIds(marbles: readonly Marble[]): string[] {
  return marbles.filter((m) => m.kind === 'slipped' && m.logId).map((m) => m.logId as string);
}

/** Fill as a whole percentage, capped at 100 (a jar is never "more than full"). */
export function fillPercent(fill: number): number {
  if (!Number.isFinite(fill) || fill <= 0) return 0;
  return Math.min(100, Math.round(fill * 100));
}

export type CalmLineKey = 'calmFull' | 'calmSteady' | 'calmSteps' | 'calmHeld' | 'calmQuiet';

/**
 * One calm line for the month. Never compares the month to an ideal and
 * never scolds: a quiet month gets a fresh start, not a warning.
 */
export function calmLineKey(input: { fill: number; effortMarbles: number; resisted: number }): CalmLineKey {
  const pct = fillPercent(input.fill);
  if (input.effortMarbles === 0) return 'calmQuiet';
  if (pct >= 85) return 'calmFull';
  if (input.resisted >= 5 && input.resisted * 2 >= input.effortMarbles) return 'calmHeld';
  if (pct >= 40) return 'calmSteady';
  return 'calmSteps';
}

/** Marbles that reflect effort: everything except un-repented slips. */
export function effortCount(byKind: Readonly<Record<MarbleKind, number>>): number {
  return (Object.keys(byKind) as MarbleKind[])
    .filter((k) => k !== 'slipped')
    .reduce((n, k) => n + (byKind[k] ?? 0), 0);
}

export interface ReviewNumbers {
  resisted: number;
  tawbah: number;
  gold: number;
  percent: number;
  calm: CalmLineKey;
  slips: SlipNote | null;
  bars: CategoryBar[];
}

/** Everything the review screen shows as numbers, from the live summary. */
export function reviewNumbers(summary: Pick<MonthSummary, 'byCategory' | 'byKind' | 'resisted' | 'tawbah' | 'fill'>): ReviewNumbers {
  const effort = effortCount(summary.byKind);
  return {
    resisted: summary.resisted,
    tawbah: summary.tawbah,
    gold: summary.byKind.gold ?? 0,
    percent: fillPercent(summary.fill),
    calm: calmLineKey({ fill: summary.fill, effortMarbles: effort, resisted: summary.resisted }),
    slips: slipNote(summary.byKind),
    bars: categoryBars(summary.byCategory),
  };
}

/** The local date (`YYYY-MM-DD`) of an ISO timestamp, in the device's time zone. */
export function localDateOf(iso: string): string | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
