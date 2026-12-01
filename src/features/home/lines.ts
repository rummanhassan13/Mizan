import {
  milestoneLine,
  mercyLine,
  openingLine,
  dayOfPeriod,
  resistedRun,
  streakLine,
  type MotivationLine,
} from '../../motivation';
import type { RamadanCountdown } from '../../calendar/hijri';
import type { LocalDate, Log } from '../../engine/types';

/**
 * Which single motivation line sits under the jar. The opening line (season
 * or jar fill) shows by default; a log can replace it for the rest of the day
 * with a gold streak line, a milestone line or a mercy line. Never more than
 * one line, never a warning.
 */

type Lang = 'en' | 'ur';

export interface OpeningInput {
  language: Lang;
  today: LocalDate;
  fill: number;
  periodDays: readonly LocalDate[];
  marbleCount: number;
  hijri: { year: number; month: number; day: number };
  ramadan: Pick<RamadanCountdown, 'daysUntil' | 'inRamadan' | 'dayOfRamadan'>;
}

export function homeOpeningLine(input: OpeningInput): MotivationLine {
  return openingLine({
    language: input.language,
    date: input.today,
    fill: input.fill,
    dayOfPeriod: dayOfPeriod(input.periodDays, input.today),
    daysInPeriod: Math.max(1, input.periodDays.length),
    marbleCount: input.marbleCount,
    season: { hijri: input.hijri, ramadan: input.ramadan },
  });
}

export type LogEvent =
  | { type: 'done'; goldEarned: boolean; habitName: string; streak: number; previousFill: number; fill: number }
  | { type: 'intended' }
  | {
      type: 'resisted';
      logs: readonly Pick<Log, 'type' | 'createdAt' | 'undoneAt'>[];
      haze: number;
      /** Set when this resist completed a seventh day in a row: a gold marble dropped. */
      gold?: { habitName: string; streak: number } | null;
    }
  | { type: 'slipped'; haze: number }
  | { type: 'tawbah'; haze: number };

/** The line a log earns, or null to keep whatever shows now. */
export function lineForEvent(event: LogEvent, language: Lang, date: LocalDate): MotivationLine | null {
  switch (event.type) {
    case 'done':
      if (event.goldEarned) {
        return streakLine({ language, date, habitName: event.habitName, kind: 'good', streak: event.streak });
      }
      return milestoneLine({ language, date, previousFill: event.previousFill, fill: event.fill });
    case 'intended':
      return null;
    case 'resisted':
      if (event.gold) {
        return streakLine({ language, date, habitName: event.gold.habitName, kind: 'bad', streak: event.gold.streak });
      }
      return mercyLine({ language, date, event: 'resisted', resistedInARow: resistedRun(event.logs), haze: event.haze });
    case 'slipped':
      return mercyLine({ language, date, event: 'slipped', haze: event.haze });
    case 'tawbah':
      return mercyLine({ language, date, event: 'tawbah', haze: event.haze });
  }
}

/** A line remembered for the day it was earned. */
export interface DatedLine {
  date: LocalDate;
  line: MotivationLine;
}

/** The one line to show: today's event line if any, else the opening line. */
export function pickHomeLine(event: DatedLine | null, opening: MotivationLine, today: LocalDate): MotivationLine {
  return event && event.date === today ? event.line : opening;
}
