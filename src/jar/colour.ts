/**
 * Small colour helpers for marble shading. Pure, so styles can be tested and
 * interpolated (the tawbah transition) without Skia.
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** Parses `#RGB` or `#RRGGBB`. Throws on anything else so bad tokens surface early. */
export function parseHex(hex: string): Rgb {
  const h = hex.trim().replace(/^#/, '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) throw new Error(`Not a hex colour: ${hex}`);
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

/** Formats a colour as `#rrggbb`. */
export function toHex({ r, g, b }: Rgb): string {
  return `#${[r, g, b].map((v) => clampByte(v).toString(16).padStart(2, '0')).join('')}`;
}

/** Linear mix of two hex colours: t=0 gives `a`, t=1 gives `b`. */
export function mixHex(a: string, b: string, t: number): string {
  const x = parseHex(a);
  const y = parseHex(b);
  const k = Math.max(0, Math.min(1, t));
  return toHex({ r: x.r + (y.r - x.r) * k, g: x.g + (y.g - x.g) * k, b: x.b + (y.b - x.b) * k });
}

/** Lightens towards white by `t` (0..1). */
export const lighten = (hex: string, t: number) => mixHex(hex, '#ffffff', t);
/** Darkens towards black by `t` (0..1). */
export const darken = (hex: string, t: number) => mixHex(hex, '#000000', t);

/** `rgba(r, g, b, a)` string, which Skia accepts anywhere a colour is expected. */
export function rgba(hex: string, alpha: number): string {
  const { r, g, b } = parseHex(hex);
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(4))})`;
}
