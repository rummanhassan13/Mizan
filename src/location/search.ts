import { CITIES, type City } from './cities';
import { COUNTRY_NAMES, countryName, type LocationLanguage } from './countries';
import { foldLatin } from './fold';

/**
 * Offline city search: prefix matching that ignores case, accents and
 * punctuation ("sao" finds São Paulo, "izmir" finds İzmir, "ndjamena"
 * finds N'Djamena), plus old names and Urdu/Arabic spellings.
 */

/** Arabic-script letters folded to one form, so Arabic and Urdu spellings match. */
const ARABIC_FOLD: Record<string, string> = {
  'ي': 'ی', // Arabic yeh → Farsi/Urdu yeh
  'ى': 'ی', // alef maksura
  'ك': 'ک', // Arabic kaf → keheh
  'ه': 'ہ', // heh → heh goal
  'ة': 'ہ', // teh marbuta
  'ۃ': 'ہ',
  'أ': 'ا',
  'إ': 'ا',
  'آ': 'ا',
  'ٱ': 'ا',
  'ۂ': 'ہ',
  'ۓ': 'ے',
  'ؤ': 'و',
  'ئ': 'ی',
};

// Arabic harakat, superscript alef and tatweel (Latin accents are folded by foldLatin).
const MARKS = /[\u064b-\u065f\u0670\u0640]/g;
const SEPARATORS = /[^0-9a-z\u0621-\u06ff]+/g;

/**
 * Lowercases, strips accents and harakat, folds letter variants, and turns
 * punctuation into single spaces. Apostrophes vanish without a space.
 */
export function normalizeSearchText(text: string): string {
  let s = foldLatin(text).replace(MARKS, '');
  s = s.replace(/[\u0600-\u06ff]/g, (ch) => ARABIC_FOLD[ch] ?? ch);
  s = s.replace(/['’`ʻʼ]/g, '');
  return s.replace(SEPARATORS, ' ').trim();
}

interface Entry {
  city: City;
  index: number;
  /** Normalised name and aliases; the name is first. */
  terms: { words: string; compact: string; alias: boolean }[];
}

let entries: Entry[] | null = null;

function buildIndex(): Entry[] {
  if (entries) return entries;
  entries = CITIES.map((city, index) => ({
    city,
    index,
    terms: [city.name, ...(city.aliases ?? [])].map((t, i) => {
      const words = normalizeSearchText(t);
      return { words, compact: words.replace(/ /g, ''), alias: i > 0 };
    }),
  }));
  return entries;
}

/** Lower is better; null when the term does not match. */
function scoreTerm(term: { words: string; compact: string }, q: { words: string; compact: string }): number | null {
  if (!q.compact) return null;
  if (term.compact === q.compact) return 0;
  if (term.compact.startsWith(q.compact)) return 1;
  // A later word starts the match: "york" finds New York, "khan" finds Rahim Yar Khan.
  const words = term.words.split(' ');
  for (let i = 1; i < words.length; i++) {
    const rest = words.slice(i).join(' ');
    if (rest.startsWith(q.words) || rest.replace(/ /g, '').startsWith(q.compact)) return 2;
  }
  return null;
}

function countryMatches(countryCode: string, query: string): boolean {
  if (!query) return true;
  const q = normalizeSearchText(query);
  if (!q) return true;
  if (countryCode.toLowerCase() === q) return true;
  if (q === 'uk' && countryCode === 'GB') return true;
  if ((q === 'usa' || q === 'america') && countryCode === 'US') return true;
  if (q === 'uae' && countryCode === 'AE') return true;
  if (q === 'ksa' && countryCode === 'SA') return true;
  const names = COUNTRY_NAMES[countryCode];
  if (!names) return false;
  return [names.en, names.ur ?? '']
    .map(normalizeSearchText)
    .some((n) => n && (n.startsWith(q) || n.replace(/ /g, '').startsWith(q.replace(/ /g, ''))));
}

export interface CitySearchOptions {
  /** Maximum results (default 20). */
  limit?: number;
  /** Country to rank first among equally good matches (e.g. the device's region). */
  preferCountry?: string | null;
}

/**
 * Finds cities whose name or alias starts with the query (or has a later
 * word that does: "york" finds New York).
 * "City, Country" narrows by country ("london, ca", "hyderabad, pakistan").
 * Results are ordered by match quality, then the preferred country, then
 * the list's own order (larger cities first). Empty queries return [].
 */
export function searchCities(query: string, options: CitySearchOptions = {}): City[] {
  const limit = options.limit ?? 20;
  const [cityPart, ...rest] = query.split(',');
  const countryPart = rest.join(',').trim();
  const words = normalizeSearchText(cityPart);
  const q = { words, compact: words.replace(/ /g, '') };
  if (!q.compact) return [];
  const prefer = options.preferCountry?.toUpperCase() ?? null;

  const hits: { city: City; score: number; index: number }[] = [];
  for (const e of buildIndex()) {
    if (countryPart && !countryMatches(e.city.countryCode, countryPart)) continue;
    let best: number | null = null;
    for (const term of e.terms) {
      const s = scoreTerm(term, q);
      if (s === null) continue;
      const scored = s + (term.alias ? 0.5 : 0);
      if (best === null || scored < best) best = scored;
    }
    if (best !== null) hits.push({ city: e.city, score: best, index: e.index });
  }
  hits.sort(
    (a, b) =>
      a.score - b.score ||
      Number(b.city.countryCode === prefer) - Number(a.city.countryCode === prefer) ||
      a.index - b.index,
  );
  return hits.slice(0, limit).map((h) => h.city);
}

/** Looks a city up by its stable id. */
export function cityById(id: string): City | null {
  return CITIES.find((c) => c.id === id) ?? null;
}

/** "Karachi, Pakistan", "Hyderabad, Telangana, India", "London, ON, Canada". */
export function cityLabel(city: City, language: LocationLanguage = 'en'): string {
  const parts = [city.name];
  if (city.region) parts.push(city.region);
  parts.push(countryName(city.countryCode, language));
  return parts.join(language === 'ur' ? '، ' : ', ');
}

const EARTH_RADIUS_KM = 6371;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in kilometres. */
export function distanceKm(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number {
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * The closest listed city to a point, with its distance. Used to name a GPS
 * position when reverse geocoding is unavailable offline.
 */
export function nearestCity(point: { latitude: number; longitude: number }): {
  city: City;
  distanceKm: number;
} {
  let best = CITIES[0];
  let bestKm = Infinity;
  for (const c of CITIES) {
    const km = distanceKm(point, c);
    if (km < bestKm) {
      best = c;
      bestKm = km;
    }
  }
  return { city: best, distanceKm: bestKm };
}
