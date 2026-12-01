import { hijriLookup, ramadanCountdown } from '../calendar/hijri';
import { hijriMonthLength } from '../calendar/umalqura';
import { addDays, toLocalDate, weekday } from '../engine/dates';
import { dayState, indexLogs, isMet } from '../engine/days';
import { isActive, isExcused, isScheduled } from '../engine/schedule';
import type { ExcusedPeriod, HijriLookup, LocalDate } from '../engine/types';
import { habitDisplayName } from '../i18n/labels';
import { locationFrom, prayerLogsOn, prayerSettingsFrom } from '../prayer/today';
import { PRAYERS, prayerTimesFor, type DayTimes, type PrayerName } from '../prayer/times';
import * as text from './strings';
import {
  atClock,
  atMinutes,
  clampTime,
  inQuietHours,
  plusMinutes,
  shiftOutOfQuiet,
  startOfLocalDay,
} from './time';
import type {
  AppSnapshot,
  ChannelId,
  NotificationKind,
  PlannedNotification,
  PlannerInput,
  ReminderHabit,
} from './types';

/**
 * The notification planner. Pure: given settings, habits, today's logs,
 * excused periods and "now", it returns every local notification for a
 * rolling window (7 days by default), already capped, quiet-hours-aware and
 * privacy-safe. The adapter then diffs this plan against what the OS has.
 *
 * Rules, in order:
 * - Nothing at or before `now`, nothing past the window.
 * - Adhan reminders and heads-ups ignore quiet hours (the user asked for them),
 *   and so do habit reminders anchored to a prayer ("after Fajr"): the user
 *   tied them to a prayer they are awake for. Clock-time habit reminders
 *   inside quiet hours are dropped. Check-ins and seasonal nudges have
 *   flexible times, so they move just outside quiet hours (a check-in stays
 *   between its prayer and the next), or drop when nothing fits.
 * - At most 6 non-prayer reminders a day (habits, nudges, countdown); the
 *   Ramadan countdown goes first, then habits, then nudges, earliest first.
 * - At most 60 in total: every adhan reminder first, then the rest by time.
 * - Bad habits never appear by name; they get a neutral check-in.
 * - Excused periods: paused habits get no reminders; prayer heads-ups and
 *   check-ins pause; fast nudges pause; night and Friday nudges switch to
 *   dhikr and dua. Adhan-time reminders continue as neutral time markers
 *   ("Dhuhr time has begun"), never "It's time for Dhuhr".
 * - Preset habits are named in the app's language, as the UI shows them.
 */

export const DEFAULT_WINDOW_DAYS = 7;
export const MAX_PENDING = 60;
export const MAX_NON_PRAYER_PER_DAY = 6;
/** Check-ins fire this long before the next prayer. */
export const CHECK_IN_LEAD_MIN = 20;

interface Candidate {
  n: PlannedNotification;
  at: number;
  /** Kept inside quiet hours (adhan, heads-up, prayer-anchored habit reminders). */
  quietExempt: boolean;
}

/** Channel each kind is delivered on. */
const CHANNEL: Record<NotificationKind, ChannelId> = {
  prayer: 'prayer',
  headsUp: 'prayer',
  checkIn: 'reminders',
  habit: 'reminders',
  sunnah: 'nudges',
  ramadan: 'nudges',
};

/** Order among equal times when trimming to the total cap. */
const KIND_ORDER: Record<NotificationKind, number> = {
  prayer: 0,
  headsUp: 1,
  checkIn: 2,
  habit: 3,
  ramadan: 4,
  sunnah: 5,
};

/** Order for the per-day cap of non-prayer reminders. */
const CAP_ORDER: Partial<Record<NotificationKind, number>> = { ramadan: 0, habit: 1, sunnah: 2 };

const safeKeyPart = (s: string) => s.replace(/[#\s]/g, '_');

/** Whether any excused period (either scope) covers a date. Salah and fasting pause under both. */
function coveredByExcuse(date: LocalDate, periods: readonly ExcusedPeriod[]): boolean {
  return periods.some((p) => p.start <= date && (p.end === null || date <= p.end));
}

/** Days on which a voluntary-fast nudge is never sent: Ramadan itself, and the Eid days. */
function noFastNudge(h: { month: number; day: number }): boolean {
  return h.month === 9 || (h.month === 10 && h.day === 1) || (h.month === 12 && h.day >= 10 && h.day <= 13);
}

/** Builds the full plan. See the module comment for the rules. */
export function planNotifications(input: PlannerInput): PlannedNotification[] {
  const { now, language: lang, prefs, location } = input;
  const days = Math.max(1, Math.floor(input.days ?? DEFAULT_WINDOW_DAYS));
  const maxPending = Math.max(0, Math.floor(input.maxPending ?? MAX_PENDING));
  const today = toLocalDate(now);
  const windowEnd = startOfLocalDay(addDays(today, days)).getTime();
  const hijri: HijriLookup = input.hijri ?? hijriLookup(input.hijriOffset);
  const window = Array.from({ length: days }, (_, i) => addDays(today, i));

  const timesCache = new Map<LocalDate, DayTimes | null>();
  const timesOn = (d: LocalDate): DayTimes | null => {
    if (!location) return null;
    if (!timesCache.has(d)) timesCache.set(d, prayerTimesFor(location, d, input.prayerSettings));
    return timesCache.get(d) ?? null;
  };

  const out: Candidate[] = [];
  const add = (
    kind: NotificationKind,
    key: string,
    at: Date | null,
    t: text.Text,
    ref: string | null,
    extra: Record<string, string> = {},
    quietExempt = kind === 'prayer' || kind === 'headsUp',
  ) => {
    if (!at || !Number.isFinite(at.getTime())) return;
    const date = toLocalDate(at);
    out.push({
      at: at.getTime(),
      quietExempt,
      n: {
        key,
        kind,
        channel: CHANNEL[kind],
        fireAt: at.toISOString(),
        title: t.title,
        body: t.body,
        ref,
        data: { key, kind, date, ...(ref ? { ref } : {}), ...extra },
      },
    });
  };

  // ---- Prayers: adhan and heads-up ----
  for (const d of window) {
    const t = timesOn(d);
    if (!t) break;
    const friday = weekday(d) === 5;
    const paused = coveredByExcuse(d, input.excused);
    for (const p of PRAYERS) {
      if (prefs.prayerReminders) {
        // On excused days salah is paused: the adhan stays only as a neutral time marker.
        const t2 = paused ? text.prayerTimeMarkerText(p, friday, lang) : text.adhanText(p, friday, lang);
        add('prayer', `prayer:${d}:${p}`, t[p], t2, p);
      }
      const lead = Math.floor(prefs.prayerHeadsUpMin);
      if (lead > 0 && !paused) {
        add('headsUp', `headsUp:${d}:${p}`, plusMinutes(t[p], -lead), text.headsUpText(p, lead, friday, lang), p);
      }
    }
  }

  // ---- Check-ins: today only, for prayers not yet logged ----
  const logIndex = indexLogs(input.todayLogs.filter((l) => l.localDate === today));
  const salahHabit =
    (input.salahHabitId ? input.habits.find((h) => h.id === input.salahHabitId) : undefined) ??
    input.habits.find((h) => h.presetKey === 'salah' && !h.archivedOn) ??
    null;
  const todayTimes = timesOn(today);
  if (
    prefs.checkIns &&
    todayTimes &&
    salahHabit &&
    isScheduled(salahHabit, today, hijri) &&
    !coveredByExcuse(today, input.excused)
  ) {
    // Per prayer: "Prayed Asr?" only when Asr itself isn't logged, whatever
    // else is (older untagged logs count in order from Fajr).
    const logged = prayerLogsOn(input.todayLogs, salahHabit.id, today);
    const tomorrowFajr = timesOn(addDays(today, 1))?.fajr ?? null;
    const friday = weekday(today) === 5;
    PRAYERS.forEach((p, i) => {
      if (logged[p] !== null || !tomorrowFajr) return;
      const next = i < PRAYERS.length - 1 ? todayTimes[PRAYERS[i + 1]] : tomorrowFajr;
      const earliest = plusMinutes(todayTimes[p], 10);
      const latest = plusMinutes(next, -CHECK_IN_LEAD_MIN);
      if (latest.getTime() < earliest.getTime()) return;
      // The Isha check-in would land before tomorrow's Fajr, usually in quiet
      // hours: move it to the latest calm moment while Isha's time is still open.
      const at = shiftOutOfQuiet(latest, prefs.quietHours, { earliest, latest });
      add('checkIn', `checkIn:${today}:${p}`, at, text.checkInText(p, friday, lang), p, { habitId: salahHabit.id });
    });
  }

  // ---- Habit reminders ----
  if (prefs.habitReminders) {
    for (const habit of input.habits) planHabit(habit);
  }

  function doneToday(habit: ReminderHabit): boolean {
    const state = dayState(logIndex, habit.id, today);
    if (!state) return false;
    if (habit.kind === 'bad') return state.resisted > 0 || state.slipped > 0;
    return isMet(habit, state) || state.intended;
  }

  function planHabit(habit: ReminderHabit) {
    const reminders = habit.reminders ?? [];
    if (reminders.length === 0) return;
    for (const d of window) {
      if (!isActive(habit, d) || !isScheduled(habit, d, hijri)) continue;
      if (isExcused(habit, d, input.excused)) continue;
      if (d === today && doneToday(habit)) continue;
      reminders.forEach((r, idx) => {
        let at: Date | null = null;
        let anchor: { prayer: PrayerName; before: boolean } | null = null;
        const name = habitDisplayName(habit, lang);
        if (r.kind === 'clock') {
          at = atClock(d, r.time);
        } else {
          const t = timesOn(d);
          if (!t) return;
          at = plusMinutes(t[r.prayer], r.offsetMin);
          anchor = { prayer: r.prayer, before: r.offsetMin < 0 };
        }
        const t =
          habit.kind === 'bad' ? text.neutralCheckInText(lang) : text.goodHabitText(name, anchor, lang);
        // A prayer-anchored reminder follows a prayer the user is awake for, so quiet hours don't drop it.
        add('habit', `habit:${safeKeyPart(habit.id)}:${d}:${idx}`, at, t, habit.id, { habitId: habit.id }, anchor !== null);
      });
    }
  }

  // ---- Seasonal nudges and the Ramadan countdown ----
  const quiet = prefs.quietHours;
  const slot = {
    morning(d: LocalDate): Date | null {
      const t = timesOn(d);
      const preferred = t
        ? clampTime(plusMinutes(t.sunrise, 75), atMinutes(d, 8 * 60), atMinutes(d, 10 * 60))
        : atMinutes(d, 8 * 60 + 30);
      return shiftOutOfQuiet(preferred, quiet, { earliest: atMinutes(d, 6 * 60), latest: atMinutes(d, 12 * 60) });
    },
    evening(d: LocalDate): Date | null {
      const t = timesOn(d);
      const earliest = t ? plusMinutes(t.maghrib, 10) : atMinutes(d, 18 * 60);
      const preferred = t
        ? clampTime(plusMinutes(t.isha, 30), plusMinutes(t.maghrib, 15), atMinutes(d, 21 * 60 + 30))
        : atMinutes(d, 20 * 60 + 30);
      const latest = atMinutes(d, 23 * 60 + 30);
      return shiftOutOfQuiet(clampTime(preferred, earliest, latest), quiet, { earliest, latest });
    },
    night(d: LocalDate): Date | null {
      const t = timesOn(d);
      const earliest = t ? t.isha : atMinutes(d, 19 * 60);
      const preferred = t ? plusMinutes(t.isha, 60) : atMinutes(d, 21 * 60);
      return shiftOutOfQuiet(preferred, quiet, { earliest, latest: atMinutes(d, 23 * 60 + 30) });
    },
  };
  const s = prefs.sunnah;

  // Fast nudges the evening before, one per target day, most specific occasion wins.
  for (let i = 1; i <= days; i++) {
    const target = addDays(today, i);
    const h = hijri(target);
    if (noFastNudge(h) || coveredByExcuse(target, input.excused)) continue;
    const w = weekday(target);
    let occasion: string | null = null;
    let t: text.Text | null = null;
    if (s.dhulHijjah && h.month === 12 && h.day === 9) {
      occasion = 'arafah';
      t = text.arafahFastText(lang);
    } else if (s.ashura && h.month === 1 && (h.day === 9 || h.day === 10)) {
      occasion = 'ashura';
      t = text.ashuraFastText(h.day as 9 | 10, lang);
    } else if (s.whiteDays && h.day >= 13 && h.day <= 15) {
      occasion = 'whiteDays';
      t = text.whiteDayFastText(h.day, h.month, lang);
    } else if (s.monThu && (w === 1 || w === 4)) {
      occasion = 'monThu';
      t = text.monThuFastText(w as 1 | 4, lang);
    }
    if (occasion && t) {
      add('sunnah', `sunnah:fast:${target}`, slot.evening(addDays(target, -1)), t, occasion, { target });
    }
  }

  for (const d of window) {
    const h = hijri(d);
    const excusedToday = coveredByExcuse(d, input.excused);
    if (s.friday && weekday(d) === 5) {
      add('sunnah', `sunnah:friday:${d}`, slot.morning(d), text.fridayText(excusedToday, lang), 'friday');
      const t = timesOn(d);
      if (t) {
        const at = shiftOutOfQuiet(plusMinutes(t.maghrib, -60), quiet, {
          earliest: t.asr,
          latest: plusMinutes(t.maghrib, -10),
        });
        add('sunnah', `sunnah:fridayDua:${d}`, at, text.fridayLastHourText(lang), 'fridayDua');
      }
    }
    if (s.dhulHijjah && h.month === 12 && h.day <= 10) {
      add('sunnah', `sunnah:dhulHijjah:${d}`, slot.morning(d), text.dhulHijjahText(h.day, lang), 'dhulHijjah');
    }
    if (s.shawwal && h.month === 10 && [2, 9, 16, 23].includes(h.day) && !excusedToday) {
      const left = hijriMonthLength(h.year, 10) - h.day + 1;
      add('sunnah', `sunnah:shawwal:${d}`, slot.morning(d), text.shawwalText(left, h.day === 2, lang), 'shawwal');
    }
    if (s.lastTenNights && h.month === 9 && h.day >= 20 && hijri(addDays(d, 1)).month === 9) {
      const night = h.day + 1;
      add('sunnah', `sunnah:night:${d}`, slot.night(d), text.lastTenNightsText(night, excusedToday, lang), 'lastTenNights');
    }
    if (prefs.ramadanCountdown) {
      const c = ramadanCountdown(d, input.hijriOffset);
      if (c.nudge) add('ramadan', `ramadan:${c.nudge}:${d}`, slot.morning(d), text.ramadanCountdownText(c.nudge, lang), String(c.nudge));
    }
  }

  return finalize(out, { now, windowEnd, quiet, maxPending });
}

function finalize(
  all: Candidate[],
  o: { now: Date; windowEnd: number; quiet: PlannerInput['prefs']['quietHours']; maxPending: number },
): PlannedNotification[] {
  const earliest = o.now.getTime() + 5_000;
  const seen = new Set<string>();
  const inWindow = all.filter((c) => {
    if (c.at < earliest || c.at >= o.windowEnd || seen.has(c.n.key)) return false;
    seen.add(c.n.key);
    return c.quietExempt || !inQuietHours(new Date(c.at), o.quiet);
  });

  // Per-day cap on non-prayer reminders.
  const perDay = new Map<string, Candidate[]>();
  const kept: Candidate[] = [];
  for (const c of inWindow) {
    if (CAP_ORDER[c.n.kind] === undefined) {
      kept.push(c);
      continue;
    }
    const day = toLocalDate(new Date(c.at));
    const list = perDay.get(day) ?? [];
    list.push(c);
    perDay.set(day, list);
  }
  for (const list of perDay.values()) {
    list.sort((a, b) => (CAP_ORDER[a.n.kind] ?? 9) - (CAP_ORDER[b.n.kind] ?? 9) || a.at - b.at);
    kept.push(...list.slice(0, MAX_NON_PRAYER_PER_DAY));
  }

  // Total cap: every adhan first, then everything else by time.
  const byTime = (a: Candidate, b: Candidate) =>
    a.at - b.at || KIND_ORDER[a.n.kind] - KIND_ORDER[b.n.kind] || (a.n.key < b.n.key ? -1 : 1);
  const adhan = kept.filter((c) => c.n.kind === 'prayer').sort(byTime);
  const rest = kept.filter((c) => c.n.kind !== 'prayer').sort(byTime);
  const chosen = [...adhan, ...rest].slice(0, o.maxPending);
  return chosen.sort(byTime).map((c) => c.n);
}

/**
 * Builds planner input from the app's stored records. `logs` may hold any
 * dates; only today's are read.
 */
export function plannerInputFrom(
  snapshot: AppSnapshot,
  now: Date,
  options: Pick<PlannerInput, 'days' | 'maxPending' | 'salahHabitId'> = {},
): PlannerInput {
  const { settings } = snapshot;
  return {
    now,
    language: settings.language,
    prefs: settings.notifications,
    location: locationFrom(settings),
    prayerSettings: prayerSettingsFrom(settings),
    habits: snapshot.habits.filter((h) => !h.archivedOn || h.archivedOn > toLocalDate(now)),
    todayLogs: snapshot.logs,
    excused: snapshot.excused,
    hijriOffset: settings.hijriOffset,
    ...options,
  };
}
