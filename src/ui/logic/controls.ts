/**
 * Pure helpers behind the UI controls (progress ring, stepper, time picker,
 * text alignment), kept apart from React so they can be unit-tested.
 */

/** Stroke dash values for a circular progress ring. `progress` is clamped to 0..1. */
export function ringDash(progress: number, radius: number): { circumference: number; offset: number } {
  const circumference = 2 * Math.PI * radius;
  const p = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  return { circumference, offset: circumference * (1 - p) };
}

/** Clamps a value into [min, max]. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Steps a stepper value, clamping into range and snapping to the step grid from `min`. */
export function stepValue(value: number, delta: number, min: number, max: number, step = 1): number {
  const next = value + delta * step;
  const snapped = Number.isFinite(min) ? min + Math.round((next - min) / step) * step : Math.round(next / step) * step;
  return clamp(Number(snapped.toFixed(6)), min, max);
}

export interface ClockParts {
  hours: number;
  minutes: number;
}

/** Parses `HH:MM` (24-hour). Returns null for anything invalid. */
export function parseClock(value: string | null | undefined): ClockParts | null {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(value ?? '');
  return m ? { hours: Number(m[1]), minutes: Number(m[2]) } : null;
}

/** Formats hours and minutes as zero-padded `HH:MM`. */
export function formatClock({ hours, minutes }: ClockParts): string {
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/**
 * Moves a clock time by whole minutes, wrapping around midnight.
 * Used by the time picker's hour (±60) and minute (±step) buttons.
 */
export function shiftClock(value: string, deltaMinutes: number): string {
  const parts = parseClock(value) ?? { hours: 0, minutes: 0 };
  const total = (((parts.hours * 60 + parts.minutes + deltaMinutes) % 1440) + 1440) % 1440;
  return formatClock({ hours: Math.floor(total / 60), minutes: total % 60 });
}

/** Snaps a clock time's minutes down to the step (e.g. 5), keeping the hour. */
export function snapClock(value: string, step: number): string {
  const parts = parseClock(value) ?? { hours: 0, minutes: 0 };
  return formatClock({ hours: parts.hours, minutes: Math.floor(parts.minutes / step) * step });
}

/** Sets just the hour or minute of a clock time, wrapping into range. */
export function setClockPart(value: string, part: 'hours' | 'minutes', next: number): string {
  const parts = parseClock(value) ?? { hours: 0, minutes: 0 };
  if (part === 'hours') return formatClock({ ...parts, hours: ((next % 24) + 24) % 24 });
  return formatClock({ ...parts, minutes: ((next % 60) + 60) % 60 });
}

export type LogicalAlign = 'start' | 'center' | 'end';

/**
 * Maps a logical text alignment to React Native's `textAlign`.
 * RN swaps `left`/`right` on its own under an RTL layout, so the physical
 * value only needs flipping when the text's direction differs from the
 * layout's (e.g. Urdu chosen but the app not yet restarted into RTL).
 */
export function textAlignFor(
  align: LogicalAlign | undefined,
  textIsRTL: boolean,
  layoutIsRTL: boolean,
): 'left' | 'right' | 'center' | undefined {
  if (!align) return undefined;
  if (align === 'center') return 'center';
  const flip = textIsRTL !== layoutIsRTL;
  const start = flip ? 'right' : 'left';
  const end = flip ? 'left' : 'right';
  return align === 'start' ? start : end;
}

/** Salah pips: which of the five are filled for a units count. */
export function pips(units: number, total = 5): boolean[] {
  return Array.from({ length: total }, (_, i) => i < units);
}

/** Which visual a habit chip uses. */
export type ChipVariant = 'single' | 'count' | 'salah' | 'bad';

/** Chooses the chip visual: bad habits get two buttons, salah five pips, count habits a ring. */
export function chipVariant(args: { kind: 'good' | 'bad'; target: number; marblePerUnit?: boolean }): ChipVariant {
  if (args.kind === 'bad') return 'bad';
  if (args.marblePerUnit && args.target === 5) return 'salah';
  return args.target > 1 ? 'count' : 'single';
}
