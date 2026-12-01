import { clampOffset } from '../calendar/hijri';
import { defaultSettingsForCountry, PRAYERS, type PrayerSettings } from '../prayer/times';
import type { Settings, SettingsPatch } from './types';

/**
 * Settings defaults and merging. Pure: used by both repositories and the store.
 */

export const DEFAULT_SETTINGS: Settings = deepFreeze({
  name: '',
  language: 'en',
  theme: 'system',
  monthMode: 'gregorian',
  hijriOffset: 0,
  lat: null,
  lng: null,
  city: null,
  countryCode: null,
  calcMethod: 'MuslimWorldLeague',
  asrMethod: 'standard',
  highLatRule: 'recommended',
  prayerAdjustments: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
  sounds: true,
  haptics: true,
  reducedMotion: false,
  appLockEnabled: false,
  appLockBiometric: false,
  notifications: {
    prayerReminders: true,
    prayerHeadsUpMin: 0,
    checkIns: true,
    habitReminders: true,
    ramadanCountdown: true,
    quietHours: { enabled: true, start: '22:30', end: '06:00' },
    sunnah: {
      monThu: false,
      whiteDays: false,
      friday: false,
      lastTenNights: false,
      dhulHijjah: false,
      ashura: false,
      shawwal: false,
    },
  },
  moonMarbles: false,
  ramadanConfirmedYear: null,
  ramadanPromptDismissedOn: null,
  onboarded: false,
});

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const v of Object.values(value)) deepFreeze(v);
    Object.freeze(value);
  }
  return value;
}

const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;

/** True for a valid `HH:MM` 24-hour clock time. */
export function isClockTime(value: unknown): value is string {
  return typeof value === 'string' && CLOCK.test(value);
}

/**
 * Applies a patch on top of settings, merging nested groups one level deep
 * and normalising values (Hijri offset clamped to −2…+2, country upper-cased,
 * invalid quiet-hour times ignored). Never mutates its inputs.
 */
export function mergeSettings(base: Settings, patch: SettingsPatch): Settings {
  const { notifications, prayerAdjustments, ...flat } = patch;
  const defined = Object.fromEntries(
    Object.entries(flat).filter(([, v]) => v !== undefined),
  ) as Partial<Settings>;
  const next: Settings = {
    ...base,
    ...defined,
    prayerAdjustments: { ...base.prayerAdjustments },
    notifications: {
      ...base.notifications,
      quietHours: { ...base.notifications.quietHours },
      sunnah: { ...base.notifications.sunnah },
    },
  };

  if (prayerAdjustments) {
    for (const p of PRAYERS) {
      const v = prayerAdjustments[p];
      if (typeof v === 'number' && Number.isFinite(v)) next.prayerAdjustments[p] = Math.round(v);
    }
  }

  if (notifications) {
    const { quietHours, sunnah, ...rest } = notifications;
    for (const [k, v] of Object.entries(rest)) {
      if (v !== undefined) (next.notifications as unknown as Record<string, unknown>)[k] = v;
    }
    if (quietHours) {
      if (quietHours.enabled !== undefined) next.notifications.quietHours.enabled = quietHours.enabled;
      if (isClockTime(quietHours.start)) next.notifications.quietHours.start = quietHours.start;
      if (isClockTime(quietHours.end)) next.notifications.quietHours.end = quietHours.end;
    }
    if (sunnah) {
      for (const [k, v] of Object.entries(sunnah)) {
        if (typeof v === 'boolean') (next.notifications.sunnah as unknown as Record<string, boolean>)[k] = v;
      }
    }
    next.notifications.prayerHeadsUpMin = Math.max(
      0,
      Math.round(Number(next.notifications.prayerHeadsUpMin) || 0),
    );
  }

  next.hijriOffset = clampOffset(Number(next.hijriOffset) || 0);
  const year = Number(next.ramadanConfirmedYear);
  next.ramadanConfirmedYear =
    next.ramadanConfirmedYear != null && Number.isInteger(year) && year > 0 ? year : null;
  next.ramadanPromptDismissedOn =
    typeof next.ramadanPromptDismissedOn === 'string' && LOCAL_DATE.test(next.ramadanPromptDismissedOn)
      ? next.ramadanPromptDismissedOn
      : null;
  if (next.countryCode) next.countryCode = next.countryCode.toUpperCase();
  return next;
}

/**
 * Rebuilds full settings from stored (possibly older or partial) values,
 * filling anything missing from the defaults. Unknown keys are dropped.
 */
export function settingsFromStored(stored: Record<string, unknown>): Settings {
  const known = Object.fromEntries(
    Object.entries(stored).filter(([k]) => k in DEFAULT_SETTINGS),
  ) as SettingsPatch;
  return mergeSettings(DEFAULT_SETTINGS, known);
}

/** The prayer-time settings in the shape `src/prayer/times.ts` expects. */
export function prayerSettingsFrom(s: Settings): PrayerSettings {
  return {
    method: s.calcMethod,
    asr: s.asrMethod,
    highLatitudeRule: s.highLatRule,
    adjustments: { ...s.prayerAdjustments },
  };
}

/**
 * Fills calculation and Asr method from the country when the patch sets a
 * country but leaves the methods out (onboarding). The user can change both later.
 */
export function withCountryDefaults(patch: SettingsPatch): SettingsPatch {
  if (!patch.countryCode) return patch;
  const d = defaultSettingsForCountry(patch.countryCode);
  return {
    ...patch,
    calcMethod: patch.calcMethod ?? d.method,
    asrMethod: patch.asrMethod ?? d.asr,
    highLatRule: patch.highLatRule ?? d.highLatitudeRule,
  };
}
