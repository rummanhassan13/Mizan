import { dayState, indexLogs } from '../engine/days';
import type { LocalDate, Log } from '../engine/types';
import { countdownTo, formatCountdown, type Countdown } from './format';
import type { PrayerLanguage } from './methods';
import {
  nextPrayer,
  PRAYERS,
  prayerTimesFor,
  type CalcMethod,
  type Location,
  type PrayerName,
  type PrayerSettings,
} from './times';

/**
 * Helpers for the prayer screen and the jar header: today's five prayers
 * with their logged state, and the countdown to the next one.
 *
 * Salah is one habit with target 5. Each "done" log says which prayer it was
 * for (`log.prayer`). Logs made before per-prayer logging have no prayer and
 * count in order from Fajr, filling whichever prayers the tagged logs left
 * open (see `prayerLogsOn`).
 */

export type PrayerState = 'past' | 'current' | 'upcoming';

export interface PrayerSlot {
  name: PrayerName;
  time: Date;
  /** True when this prayer is logged today. */
  logged: boolean;
  /**
   * `current` while its time is in (Fajr until sunrise, Isha until midnight,
   * the others until the next prayer); `past` after that; `upcoming` before.
   */
  state: PrayerState;
  /** True for the next prayer to begin today. */
  isNext: boolean;
}

export interface TodayPrayers {
  date: LocalDate;
  prayers: PrayerSlot[];
  sunrise: Date;
  /** How many of today's prayers are logged (0–5). */
  loggedCount: number;
  /** The next prayer to begin, rolling over to tomorrow's Fajr after Isha. */
  next: { name: PrayerName; time: Date; tomorrow: boolean };
}

/** For each prayer, the id of the salah log that covers it today, or null when it isn't logged. */
export type PrayerLogs = Record<PrayerName, string | null>;

const noPrayerLogs = (): PrayerLogs => ({ fajr: null, dhuhr: null, asr: null, maghrib: null, isha: null });

/**
 * Which of a date's prayers a salah habit's logs cover, and the log behind
 * each. Only active (not undone) "done" logs count. A log tagged with a
 * prayer covers that prayer; an untagged log (made before per-prayer logging)
 * or any unit beyond the first of a tagged log, or a second log for a prayer
 * already covered, fills the earliest open prayers in order from Fajr. So the
 * number of prayers covered always equals the habit's units, capped at five,
 * which is also how many marbles the engine drops.
 */
export function prayerLogsOn(logs: readonly Log[], habitId: string, date: LocalDate): PrayerLogs {
  const out = noPrayerLogs();
  const active = logs
    .map((l, i) => ({ l, i }))
    .filter(({ l }) => l.habitId === habitId && l.localDate === date && l.type === 'done' && !l.undoneAt)
    .sort((a, b) => (a.l.createdAt < b.l.createdAt ? -1 : a.l.createdAt > b.l.createdAt ? 1 : a.i - b.i))
    .map(({ l }) => l);
  const inOrder: string[] = [];
  for (const l of active) {
    let units = Math.max(0, Math.round(l.count));
    if (units === 0) continue;
    if (l.prayer && PRAYERS.includes(l.prayer) && out[l.prayer] === null) {
      out[l.prayer] = l.id;
      units -= 1;
    }
    for (let u = 0; u < units; u++) inOrder.push(l.id);
  }
  for (const id of inOrder) {
    const open = PRAYERS.find((p) => out[p] === null);
    if (!open) break;
    out[open] = id;
  }
  return out;
}

/** The prayers covered in a `PrayerLogs`, in order. */
export function loggedPrayers(logged: PrayerLogs): PrayerName[] {
  return PRAYERS.filter((p) => logged[p] !== null);
}

/**
 * The prayer a one-tap log (the salah chip on the jar screen) should mark:
 * the first unlogged prayer whose time has begun, or, when none has (or
 * there are no times because no location is set), the first unlogged prayer
 * in order. Null once all five are logged.
 */
export function prayerToLog(
  logged: PrayerLogs,
  starts: Partial<Record<PrayerName, Date>> | null,
  now: Date,
): PrayerName | null {
  const open = PRAYERS.filter((p) => logged[p] === null);
  if (open.length === 0) return null;
  if (starts) {
    const begun = open.find((p) => {
      const at = starts[p];
      return at != null && at.getTime() <= now.getTime();
    });
    if (begun) return begun;
  }
  return open[0];
}

/** Number of prayers logged for a given count of salah units (clamped to 0–5). */
export function loggedPrayerCount(units: number): number {
  return Math.max(0, Math.min(PRAYERS.length, Math.floor(units)));
}

/** Whether a prayer is logged, given today's salah units (prayers are logged in order). */
export function isPrayerLogged(prayer: PrayerName, units: number): boolean {
  return PRAYERS.indexOf(prayer) < loggedPrayerCount(units);
}

/** The first prayer not yet logged today, or null when all five are. */
export function nextUnloggedPrayer(units: number): PrayerName | null {
  return PRAYERS[loggedPrayerCount(units)] ?? null;
}

/** Salah units logged on a date for a habit, from its (non-undone) logs. */
export function salahUnitsOn(logs: readonly Log[], habitId: string, date: LocalDate): number {
  return dayState(indexLogs(logs), habitId, date)?.units ?? 0;
}

/** The salah habit among the user's habits: the `salah` preset, if present and not archived. */
export function findSalahHabit<H extends { presetKey?: string | null; archivedOn?: string | null }>(
  habits: readonly H[],
): H | null {
  return habits.find((h) => h.presetKey === 'salah' && !h.archivedOn) ?? null;
}

const endOfDay = (date: LocalDate) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d + 1);
};

/**
 * Today's five prayers with times, logged state, which one is in, and the
 * next one to begin. `logged` is today's `prayerLogsOn` result, or a count of
 * salah units (then the first `units` prayers count as logged, in order).
 */
export function todaysPrayers(
  location: Location,
  date: LocalDate,
  settings: PrayerSettings,
  logged: PrayerLogs | number,
  now: Date,
): TodayPrayers {
  const t = prayerTimesFor(location, date, settings);
  const next = nextPrayer(location, date, now, settings);
  // nextPrayer only rolls over to tomorrow's Fajr once today's Isha has begun.
  const tomorrow = next.time.getTime() > t.isha.getTime();
  const isLogged = (name: PrayerName, i: number) =>
    typeof logged === 'number' ? i < loggedPrayerCount(logged) : logged[name] !== null;
  const prayers = PRAYERS.map((name, i): PrayerSlot => {
    const start = t[name];
    const end =
      name === 'fajr' ? t.sunrise : name === 'isha' ? endOfDay(date) : t[PRAYERS[i + 1]];
    const nowMs = now.getTime();
    const state: PrayerState =
      nowMs < start.getTime() ? 'upcoming' : nowMs < end.getTime() ? 'current' : 'past';
    return {
      name,
      time: start,
      logged: isLogged(name, i),
      state,
      isNext: !tomorrow && next.name === name,
    };
  });
  const loggedCount = prayers.filter((p) => p.logged).length;
  return { date, prayers, sunrise: t.sunrise, loggedCount, next: { ...next, tomorrow } };
}

export interface NextPrayerCountdown {
  name: PrayerName;
  time: Date;
  countdown: Countdown;
  /** "2h 14m" / "2 گھنٹے 14 منٹ". */
  label: string;
}

/** The next prayer and a countdown label for the jar header. */
export function nextPrayerCountdown(
  location: Location,
  today: LocalDate,
  now: Date,
  settings: PrayerSettings,
  language: PrayerLanguage = 'en',
): NextPrayerCountdown {
  const next = nextPrayer(location, today, now, settings);
  const countdown = countdownTo(next.time, now);
  return { ...next, countdown, label: formatCountdown(countdown.totalMs, language) };
}

/** The prayer-related fields of the app's settings record. */
export interface PrayerSettingsSource {
  calcMethod: CalcMethod;
  asrMethod: PrayerSettings['asr'];
  highLatRule: PrayerSettings['highLatitudeRule'];
  prayerAdjustments?: Partial<Record<PrayerName, number>> | null;
  lat?: number | null;
  lng?: number | null;
}

/** Maps the stored settings record to the shape `prayerTimesFor` takes. */
export function prayerSettingsFrom(s: PrayerSettingsSource): PrayerSettings {
  return {
    method: s.calcMethod,
    asr: s.asrMethod,
    highLatitudeRule: s.highLatRule,
    adjustments: { ...(s.prayerAdjustments ?? {}) },
  };
}

/** The saved location from settings, or null until the user has set one. */
export function locationFrom(s: Pick<PrayerSettingsSource, 'lat' | 'lng'>): Location | null {
  if (typeof s.lat !== 'number' || typeof s.lng !== 'number') return null;
  if (!Number.isFinite(s.lat) || !Number.isFinite(s.lng)) return null;
  return { latitude: s.lat, longitude: s.lng };
}
