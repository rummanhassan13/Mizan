import { hijriMonthName } from '../calendar/hijri';
import { weekday } from '../engine/dates';
import type { LocalDate, Log } from '../engine/types';
import { COPY, FILL_PHRASES, type Situation } from './copy';
import { pickSeeded } from './seed';
import type { LineContext, MotivationKind, MotivationLanguage, MotivationLine } from './types';
import { capitalise, fill, numberWord, ordinal, softenName, streakSpan } from './words';

/**
 * Pure motivation line builders. Each returns exactly one short line in the
 * requested language, chosen deterministically from a few variants using the
 * date as seed, so the line is stable for the day and varies across days.
 */

function line(
  kind: MotivationKind,
  situation: Situation,
  ctx: LineContext,
  values: Record<string, string | number> = {},
  salt = '',
): MotivationLine {
  const { item, index } = pickSeeded(COPY[ctx.language][situation], ctx.date, situation, salt);
  return { kind, key: `${situation}#${index}`, text: fill(item, values) };
}

/** "Half" / "آدھا" for a fill fraction, or null below a quarter. */
export function fillPhrase(fillLevel: number, language: MotivationLanguage): string | null {
  const phrase = FILL_PHRASES.find((p) => fillLevel >= p.min);
  return phrase ? phrase[language] : null;
}

function dayLabel(day: number, language: MotivationLanguage): string {
  return language === 'en' ? ordinal(day) : String(day);
}

export interface JarLineInput extends LineContext {
  /** Sum of marble sizes; 1 is exactly full. */
  fill: number;
  /** 1-based day of the current month jar (Gregorian or Hijri). */
  dayOfPeriod: number;
  daysInPeriod: number;
  marbleCount: number;
}

/**
 * The line under the jar when the app opens ("Half full and it's only the 12th.").
 * Ahead of pace it celebrates; behind pace it encourages, never scolds.
 */
export function jarLine(input: JarLineInput): MotivationLine {
  const { language, fill: level, dayOfPeriod, daysInPeriod, marbleCount } = input;
  const day = Math.max(1, Math.min(dayOfPeriod, daysInPeriod));
  const lastDay = day >= daysInPeriod;

  if (level >= 1) return line('jar', lastDay ? 'jar.fullEnd' : 'jar.full', input);
  if (marbleCount <= 0) return line('jar', day <= 3 ? 'jar.empty.start' : 'jar.empty.later', input);

  const expected = day / Math.max(1, daysInPeriod);
  const pace = level / expected;
  const phrase = fillPhrase(level, language);
  const values = {
    fill: phrase ?? '',
    day: dayLabel(day, language),
    count: marbleCount,
  };

  if (phrase) {
    if (pace >= 1.1 && !lastDay) return line('jar', 'jar.ahead', input, values);
    if (pace >= 0.7) return line('jar', 'jar.steady', input, values);
    return line('jar', 'jar.growing', input, values);
  }
  if (pace >= 1.1 && marbleCount >= 2 && !lastDay) return line('jar', 'jar.fewAhead', input, values);
  return line('jar', 'jar.growing', input, values);
}

export interface StreakLineInput extends LineContext {
  /** The name as shown in the UI (already translated for presets). */
  habitName: string;
  kind: 'good' | 'bad';
  /** Streak length on the day gold was earned (7, 14, 21…). */
  streak: number;
}

/** Shown when a gold marble drops ("Seven days of morning adhkar. Here's your gold marble."). */
export function streakLine(input: StreakLineInput): MotivationLine {
  const values = {
    span: streakSpan(input.streak, input.language),
    habit: softenName(input.habitName, input.language),
  };
  return line('streak', input.kind === 'bad' ? 'streak.bad' : 'streak.good', input, values, String(input.streak));
}

export type MercyEvent = 'resisted' | 'slipped' | 'tawbah';

export interface MercyLineInput extends LineContext {
  event: MercyEvent;
  /** Consecutive resisted logs with no slip in between (see `resistedRun`). */
  resistedInARow?: number;
  /** Haze level (0–5) after the event. */
  haze: number;
}

/**
 * After resisting, slipping or making tawbah. Always mercy-first: a slip
 * gets reassurance and an open door, never a warning.
 */
export function mercyLine(input: MercyLineInput): MotivationLine {
  const salt = `${input.event}:${input.resistedInARow ?? 0}`;
  switch (input.event) {
    case 'slipped':
      return line('mercy', 'mercy.slipped', input, {}, salt);
    case 'tawbah':
      return line('mercy', input.haze > 0 ? 'mercy.tawbah.hazy' : 'mercy.tawbah.clear', input, {}, salt);
    case 'resisted': {
      const run = input.resistedInARow ?? 1;
      if (run < 3) return line('mercy', 'mercy.resisted.one', input, {}, salt);
      const values = { Count: capitalise(numberWord(run, input.language)), count: run };
      return line('mercy', input.haze > 0 ? 'mercy.resisted.run' : 'mercy.resisted.runClear', input, values, salt);
    }
  }
}

/**
 * Consecutive resisted logs across bad habits, newest backwards, stopping at
 * the most recent slip. Undone logs are ignored. Feeds `mercyLine`.
 */
export function resistedRun(logs: readonly Pick<Log, 'type' | 'createdAt' | 'undoneAt'>[]): number {
  const relevant = logs
    .filter((l) => !l.undoneAt && (l.type === 'resisted' || l.type === 'slipped'))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
  let run = 0;
  for (const l of relevant) {
    if (l.type === 'slipped') break;
    run += 1;
  }
  return run;
}

export type Milestone = 0.25 | 0.5 | 1;
const MILESTONES: readonly Milestone[] = [1, 0.5, 0.25];

/** The largest milestone crossed going from `previousFill` to `fill`, or null. */
export function crossedMilestone(previousFill: number, fillLevel: number): Milestone | null {
  return MILESTONES.find((m) => previousFill < m && fillLevel >= m) ?? null;
}

export interface MilestoneLineInput extends LineContext {
  previousFill: number;
  fill: number;
}

/** A line for the jar's wobble at a quarter, half and full; null if no milestone was crossed. */
export function milestoneLine(input: MilestoneLineInput): MotivationLine | null {
  const m = crossedMilestone(input.previousFill, input.fill);
  if (m === null) return null;
  const situation: Situation = m === 1 ? 'milestone.full' : m === 0.5 ? 'milestone.half' : 'milestone.quarter';
  return line('milestone', situation, input);
}

export interface SeasonLineInput extends LineContext {
  /** Today's Hijri date with the user's offset applied. */
  hijri: { year: number; month: number; day: number };
  /** From `ramadanCountdown(today, offset)` in src/calendar/hijri.ts. */
  ramadan: { daysUntil: number; inRamadan: boolean; dayOfRamadan: number | null };
  /** Show the Ramadan countdown from this many days out (default 30). */
  countdownFrom?: number;
}

const MUHARRAM = 1;
const SHAWWAL = 10;
const DHUL_HIJJAH = 12;

/**
 * A seasonal line for special days, or null on an ordinary day. Ramadan
 * dates are always marked "expected" until the user confirms the moon.
 */
export function seasonLine(input: SeasonLineInput): MotivationLine | null {
  const { hijri, ramadan, language } = input;
  const countdownFrom = input.countdownFrom ?? 30;

  if (ramadan.inRamadan && ramadan.dayOfRamadan) {
    if (ramadan.dayOfRamadan >= 21) return line('season', 'season.lastTen', input);
    return line('season', 'season.ramadanDay', input, { n: ramadan.dayOfRamadan });
  }
  if (hijri.month === SHAWWAL && hijri.day === 1) return line('season', 'season.eidFitr', input);
  if (hijri.month === DHUL_HIJJAH && hijri.day === 10) return line('season', 'season.eidAdha', input);
  if (hijri.month === DHUL_HIJJAH && hijri.day === 9) return line('season', 'season.arafah', input);
  if (hijri.month === MUHARRAM && hijri.day === 10) return line('season', 'season.ashura', input);
  if (hijri.month === MUHARRAM && hijri.day === 9) return line('season', 'season.ashuraEve', input);
  if (hijri.month === DHUL_HIJJAH && hijri.day <= 8) return line('season', 'season.dhulHijjah', input);
  if (!ramadan.inRamadan && ramadan.daysUntil === 1) return line('season', 'season.ramadanTomorrow', input);
  if (!ramadan.inRamadan && ramadan.daysUntil > 1 && ramadan.daysUntil <= countdownFrom) {
    return line('season', 'season.ramadanCountdown', input, { n: ramadan.daysUntil });
  }
  if (hijri.day >= 13 && hijri.day <= 15) {
    return line('season', 'season.whiteDays', input, { month: hijriMonthName(hijri.month, language) });
  }
  if (weekday(input.date) === 5) return line('season', 'season.friday', input);
  if (hijri.month === SHAWWAL) return line('season', 'season.shawwal', input);
  return null;
}

/** The first non-null line: lets screens apply a priority order and still show only one. */
export function firstLine(...lines: (MotivationLine | null | undefined)[]): MotivationLine | null {
  return lines.find((l): l is MotivationLine => !!l) ?? null;
}

export interface OpeningLineInput extends JarLineInput {
  season?: Omit<SeasonLineInput, keyof LineContext> | null;
}

/**
 * The single line to show when the app opens: a season line on a special
 * day, otherwise the jar line.
 */
export function openingLine(input: OpeningLineInput): MotivationLine {
  const { season, ...jar } = input;
  const s = season ? seasonLine({ ...season, language: input.language, date: input.date }) : null;
  return s ?? jarLine(jar);
}

/** 1-based position of `today` in the jar's days (clamped), for `jarLine`'s `dayOfPeriod`. */
export function dayOfPeriod(days: readonly LocalDate[], today: LocalDate): number {
  const i = days.indexOf(today);
  return i >= 0 ? i + 1 : today < (days[0] ?? today) ? 1 : days.length;
}
