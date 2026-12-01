import type { PrayerLanguage } from './methods';

/**
 * Time and countdown formatting without Intl, so it behaves the same on
 * Hermes and in tests. Times are shown in the device's local time zone.
 */

export interface TimeFormatOptions {
  /** 12-hour clock with AM/PM (default) or 24-hour clock. */
  hour12?: boolean;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** "5:42 AM" (12-hour, default) or "05:42" (24-hour), in device local time. */
export function formatPrayerTime(time: Date, options: TimeFormatOptions = {}): string {
  const h = time.getHours();
  const m = time.getMinutes();
  if (options.hour12 === false) return `${pad2(h)}:${pad2(m)}`;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad2(m)} ${h < 12 ? 'AM' : 'PM'}`;
}

export interface Countdown {
  /** Milliseconds left, never negative. */
  totalMs: number;
  hours: number;
  minutes: number;
  seconds: number;
}

/** Time left from `now` until `target`, split into parts (zero once passed). */
export function countdownTo(target: Date, now: Date): Countdown {
  const totalMs = Math.max(0, target.getTime() - now.getTime());
  const totalSec = Math.floor(totalMs / 1000);
  return {
    totalMs,
    hours: Math.floor(totalSec / 3600),
    minutes: Math.floor((totalSec % 3600) / 60),
    seconds: totalSec % 60,
  };
}

/**
 * A short countdown: "2h 14m", "14m", "45s" (English) or "2 گھنٹے 14 منٹ" (Urdu).
 * Seconds only show in the last minute; minutes round down.
 */
export function formatCountdown(ms: number, language: PrayerLanguage = 'en'): string {
  const c = countdownTo(new Date(Math.max(0, ms)), new Date(0));
  const ur = language === 'ur';
  if (c.hours === 0 && c.minutes === 0) return ur ? `${c.seconds} سیکنڈ` : `${c.seconds}s`;
  if (c.hours === 0) return ur ? `${c.minutes} منٹ` : `${c.minutes}m`;
  if (ur) return c.minutes ? `${c.hours} گھنٹے ${c.minutes} منٹ` : `${c.hours} گھنٹے`;
  return c.minutes ? `${c.hours}h ${c.minutes}m` : `${c.hours}h`;
}
