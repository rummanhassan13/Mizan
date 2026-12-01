/**
 * Accent folding that does not depend on String.prototype.normalize, so ids
 * and search behave the same on Hermes, JSC and Node. Precomposed Latin
 * letters map to their base letters; NFD is applied too when available.
 */

const GROUPS: Record<string, string> = {
  a: 'àáâãäåāăą',
  c: 'çćčĉċ',
  d: 'ďđð',
  e: 'èéêëēĕėęě',
  g: 'ğĝġģ',
  h: 'ĥħ',
  i: 'ìíîïĩīĭįıİ',
  j: 'ĵ',
  k: 'ķ',
  l: 'ĺļľŀł',
  n: 'ñńņňŉ',
  o: 'òóôõöøōŏő',
  r: 'ŕŗř',
  s: 'śŝşšș',
  t: 'ţťŧț',
  u: 'ùúûüũūŭůűų',
  w: 'ŵ',
  y: 'ýÿŷ',
  z: 'źżž',
};

const MAP: Record<string, string> = { ß: 'ss', æ: 'ae', œ: 'oe', þ: 'th' };
for (const [base, letters] of Object.entries(GROUPS)) {
  for (const ch of letters) MAP[ch] = base;
}

const COMBINING = /[\u0300-\u036f]/g;

/** Lowercases and removes Latin accents: "Şanlıurfa" → "sanliurfa", "São" → "sao". */
export function foldLatin(text: string): string {
  let s = text.toLowerCase();
  if (typeof s.normalize === 'function') {
    try {
      s = s.normalize('NFD');
    } catch {
      // Engines without normalization data fall back to the table below.
    }
  }
  let out = '';
  for (const ch of s) out += MAP[ch] ?? ch;
  // Lowercasing "İ" yields "i" plus a combining dot even without NFD.
  return out.replace(COMBINING, '');
}
