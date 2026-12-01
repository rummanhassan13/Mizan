import type { LocalDate } from '../engine/types';

export type MotivationLanguage = 'en' | 'ur';

export type MotivationKind = 'jar' | 'streak' | 'mercy' | 'milestone' | 'season';

/** One warm line for the jar screen. Never more than one sentence pair, never a list. */
export interface MotivationLine {
  kind: MotivationKind;
  /** Stable id of the situation and variant, e.g. `jar.ahead#1`; handy for tests and analytics-free dedupe. */
  key: string;
  text: string;
}

/** Common inputs: the language and the local date used to seed variety. */
export interface LineContext {
  language: MotivationLanguage;
  date: LocalDate;
}
