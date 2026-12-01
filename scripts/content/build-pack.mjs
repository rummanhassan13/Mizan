#!/usr/bin/env node
/**
 * Builds src/content/pack.json from published sources.
 *
 *   node scripts/content/build-pack.mjs [--out src/content/pack.json] [--cache <dir>]
 *
 * Religious text is never typed by hand. Every ayah and hadith is fetched:
 *  - Quran: api.alquran.cloud, editions quran-uthmani (Tanzil Uthmani text),
 *    en.pickthall (Pickthall, 1930) and ur.jalandhry (Fateh Muhammad Jalandhry).
 *  - Hadith: fawazahmed0/hadith-api via jsDelivr, editions ara-, eng- and urd-
 *    for Sahih al-Bukhari and Sahih Muslim.
 *
 * Each fetched item is checked: the text is non-empty in the right script, the
 * fetched reference matches the requested one, and the English contains the
 * curated keywords. Anything that fails is left out and reported; nothing is
 * ever filled in by hand.
 *
 * Review state survives a rebuild: when an item's text is unchanged (same
 * textHash), its reviewStatus, reviewedBy and reviewedAt are kept from the
 * existing pack; if the text changed, the item goes back to 'pending'.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HADITH, QURAN } from './curation.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');

const args = process.argv.slice(2);
const argValue = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const OUT = resolve(ROOT, argValue('--out', 'src/content/pack.json'));
const CACHE = resolve(argValue('--cache', join(tmpdir(), 'mizan-content-cache')));

const PACK_VERSION = 1;
const QURAN_API = 'https://api.alquran.cloud/v1/ayah';
const QURAN_EDITIONS = ['quran-uthmani', 'en.pickthall', 'ur.jalandhry'];
const HADITH_CDN = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions';

/** Words that mark a warning; such text must never be shown straight after a slip. */
const WARNING_WORDS = /\b(hell|fire|punish\w*|torment|doom|chastis\w*|penalt\w*)\b/i;

const ARABIC_SCRIPT = /[؀-ۿ]/;
const LATIN_SCRIPT = /[A-Za-z]/;

const ATTRIBUTION = {
  quran: {
    arabicSource: 'Tanzil Quran Text (Uthmani), tanzil.net, via api.alquran.cloud',
    english: 'Mohammed Marmaduke Pickthall, The Meaning of the Glorious Koran (1930)',
    urdu: 'Fateh Muhammad Jalandhry',
    licence:
      'Arabic: Tanzil Quran Text, CC BY 3.0, verbatim copies only with attribution to tanzil.net; the text must not be changed. ' +
      'English: Pickthall (d. 1936), 1930 translation, public domain. ' +
      'Urdu: Jalandhry (d. 1960), public domain in Pakistan (life + 50 years); confirm for other release territories before launch.',
  },
  bukhari: {
    arabicSource: 'Sahih al-Bukhari, Arabic, via fawazahmed0/hadith-api (edition ara-bukhari)',
    english: 'Muhammad Muhsin Khan (edition eng-bukhari)',
    urdu: 'Translator not named by the source (edition urd-bukhari)',
  },
  muslim: {
    arabicSource: 'Sahih Muslim, Arabic, via fawazahmed0/hadith-api (edition ara-muslim)',
    english: 'Abdul Hamid Siddiqui (edition eng-muslim)',
    urdu: 'Translator not named by the source (edition urd-muslim)',
  },
};
const HADITH_LICENCE =
  'Compilation released into the public domain (Unlicense) by fawazahmed0/hadith-api. ' +
  'The copyright status of the underlying English and Urdu translations is not stated by the source: ' +
  'a reviewer must confirm permission or public-domain status before release.';

const COLLECTION_NAME = { bukhari: 'Sahih al-Bukhari', muslim: 'Sahih Muslim' };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** GET JSON with a few retries; returns null instead of throwing on failure. */
async function getJson(url, attempts = 3) {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, { headers: { accept: 'application/json' } });
      if (res.ok) return await res.json();
      if (res.status === 404) return null;
    } catch {
      // network error: retry below
    }
    await sleep(500 * (i + 1));
  }
  return null;
}

/** Downloads a whole hadith edition once and caches it on disk. */
async function loadEdition(name) {
  mkdirSync(CACHE, { recursive: true });
  const file = join(CACHE, `${name}.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  // The CDN README asks callers to fall back between .min.json and .json.
  const data = (await getJson(`${HADITH_CDN}/${name}.min.json`)) ?? (await getJson(`${HADITH_CDN}/${name}.json`));
  if (!data || !Array.isArray(data.hadiths)) throw new Error(`Could not download hadith edition ${name}`);
  writeFileSync(file, JSON.stringify(data));
  return data;
}

const clean = (s) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : '');
const containsAll = (text, words) => words.every((w) => text.toLowerCase().includes(w.toLowerCase()));
const textHash = (item) =>
  createHash('sha256').update([item.arabic, item.english, item.urdu ?? ''].join('\u0000')).digest('hex');

/** Fetches one ayah in all three editions and validates it. */
async function buildAyah(spec) {
  const [surah, ayah] = spec.ref.split(':').map(Number);
  const url = `${QURAN_API}/${surah}:${ayah}/editions/${QURAN_EDITIONS.join(',')}`;
  const body = await getJson(url);
  if (!body || body.code !== 200 || !Array.isArray(body.data)) return { error: `fetch failed (${url})` };
  const byEdition = Object.fromEntries(body.data.map((d) => [d.edition?.identifier, d]));
  for (const ed of QURAN_EDITIONS) {
    const d = byEdition[ed];
    if (!d) return { error: `edition ${ed} missing` };
    if (d.surah?.number !== surah || d.numberInSurah !== ayah) return { error: `edition ${ed} returned a different ayah` };
  }
  const arabic = clean(byEdition['quran-uthmani'].text);
  const english = clean(byEdition['en.pickthall'].text);
  const urdu = clean(byEdition['ur.jalandhry'].text);
  if (!ARABIC_SCRIPT.test(arabic)) return { error: 'Arabic text empty or not Arabic script' };
  if (!LATIN_SCRIPT.test(english)) return { error: 'English text empty' };
  if (!ARABIC_SCRIPT.test(urdu)) return { error: 'Urdu text empty or not Arabic script' };
  if (!containsAll(english, spec.expect)) return { error: `English does not contain ${JSON.stringify(spec.expect)}` };
  const surahName = byEdition['en.pickthall'].surah.englishName;
  const a = ATTRIBUTION.quran;
  return {
    item: {
      id: `quran-${surah}-${ayah}`,
      type: spec.type ?? 'ayah',
      arabic,
      english,
      urdu,
      source: 'Quran',
      reference: `${surah}:${ayah}`,
      citation: `Quran ${surah}:${ayah} (${surahName})`,
      grading: null,
      arabicSource: a.arabicSource,
      translator: { english: a.english, urdu: a.urdu },
      licence: a.licence,
      sourceUrl: url,
      tags: [...spec.tags].sort(),
    },
  };
}

/** Finds a hadith by its reference number inside an edition. */
function findHadith(edition, collection, number) {
  if (collection === 'bukhari') return edition.hadiths.find((h) => String(h.hadithnumber) === number);
  // Muslim: match the Abd al-Baqi number the source stores in `arabicnumber`.
  return edition.hadiths.find((h) => h.arabicnumber != null && String(h.arabicnumber) === number);
}

/** Only sahih and hasan narrations go in; empty grades mean the collection's own (sahih) grading. */
function gradeOf(hadith, collection) {
  const grades = Array.isArray(hadith.grades) ? hadith.grades : [];
  if (grades.length === 0) return { ok: true, grading: `Sahih (${COLLECTION_NAME[collection]})` };
  const ok = grades.every((g) => /^(sahih|hasan)/i.test(String(g.grade).trim()));
  return { ok, grading: grades.map((g) => `${g.grade} (${g.name})`).join('; ') };
}

async function buildHadith(spec) {
  const { collection, number } = spec;
  const [eng, ara, urd] = await Promise.all(
    ['eng', 'ara', 'urd'].map((lang) => loadEdition(`${lang}-${collection}`).catch(() => null)),
  );
  if (!eng || !ara) return { error: 'edition download failed' };
  const h = findHadith(eng, collection, number);
  if (!h) return { error: 'reference not found in English edition' };
  // Editions share `hadithnumber`, so the Arabic and Urdu entries line up with the English one.
  const sameNumber = (ed) => ed?.hadiths.find((x) => x.hadithnumber === h.hadithnumber);
  const hAra = sameNumber(ara);
  const hUrd = sameNumber(urd);
  const english = clean(h.text);
  const arabic = clean(hAra?.text);
  const urduText = clean(hUrd?.text);
  if (!LATIN_SCRIPT.test(english)) return { error: 'English text empty' };
  if (!ARABIC_SCRIPT.test(arabic)) return { error: 'Arabic text empty or not Arabic script' };
  if (!containsAll(english, spec.expect)) return { error: `English does not contain ${JSON.stringify(spec.expect)}` };
  const grade = gradeOf(h, collection);
  if (!grade.ok) return { error: `grading not sahih/hasan: ${grade.grading}` };
  const displayNumber = collection === 'muslim' ? number.split('.')[0] : number;
  const a = ATTRIBUTION[collection];
  return {
    item: {
      id: `${collection}-${number.replace('.', '-')}`,
      type: spec.type ?? 'hadith',
      arabic,
      english,
      urdu: ARABIC_SCRIPT.test(urduText) ? urduText : null,
      source: COLLECTION_NAME[collection],
      reference: number,
      citation: `${COLLECTION_NAME[collection]} ${displayNumber}`,
      grading: grade.grading,
      arabicSource: a.arabicSource,
      translator: { english: a.english, urdu: ARABIC_SCRIPT.test(urduText) ? a.urdu : null },
      licence: HADITH_LICENCE,
      sourceUrl: `${HADITH_CDN}/eng-${collection}/${h.hadithnumber}.json`,
      tags: [...spec.tags].sort(),
    },
  };
}

/** Carries review decisions over from the previous pack when the text is unchanged. */
function withReview(item, previous) {
  const hash = textHash(item);
  const prev = previous.get(item.id);
  const keep = prev && prev.textHash === hash;
  return {
    ...item,
    textHash: hash,
    reviewStatus: keep ? prev.reviewStatus : 'pending',
    reviewedBy: keep ? prev.reviewedBy : null,
    reviewedAt: keep ? (prev.reviewedAt ?? null) : null,
  };
}

/** Drops the after_slip tag from any item whose English carries a warning. */
function enforceTone(item, warnings) {
  if (item.tags.includes('after_slip') && WARNING_WORDS.test(item.english)) {
    warnings.push(`${item.id}: removed after_slip tag (warning wording)`);
    return { ...item, tags: item.tags.filter((t) => t !== 'after_slip') };
  }
  return item;
}

async function main() {
  const previous = new Map();
  if (existsSync(OUT)) {
    try {
      for (const it of JSON.parse(readFileSync(OUT, 'utf8')).items ?? []) previous.set(it.id, it);
    } catch {
      console.warn(`Existing ${OUT} is not valid JSON; review states start fresh.`);
    }
  }

  const items = [];
  const failures = [];
  const warnings = [];
  for (const spec of QURAN) {
    const r = await buildAyah(spec);
    if (r.item) items.push(withReview(enforceTone(r.item, warnings), previous));
    else failures.push(`Quran ${spec.ref}: ${r.error}`);
  }
  for (const spec of HADITH) {
    const r = await buildHadith(spec);
    if (r.item) items.push(withReview(enforceTone(r.item, warnings), previous));
    else failures.push(`${spec.collection} ${spec.number}: ${r.error}`);
  }

  const pack = {
    format: 'mizan-content-pack',
    version: PACK_VERSION,
    generatedAt: new Date().toISOString(),
    sources: [
      { name: 'Tanzil Quran Text (Uthmani)', url: 'https://tanzil.net', licence: 'CC BY 3.0 (verbatim, with attribution)' },
      { name: 'AlQuran Cloud API', url: 'https://alquran.cloud/api' },
      { name: 'fawazahmed0/hadith-api', url: 'https://github.com/fawazahmed0/hadith-api', licence: 'Unlicense (public domain)' },
    ],
    items,
  };
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, `${JSON.stringify(pack, null, 2)}\n`);

  const count = (t) => items.filter((i) => i.type === t).length;
  console.log(`Wrote ${OUT}: ${count('ayah')} ayat, ${count('hadith')} hadith, ${count('dua')} duas.`);
  for (const w of warnings) console.warn(`Tone: ${w}`);
  if (failures.length) {
    console.warn(`Left out ${failures.length} item(s):`);
    for (const f of failures) console.warn(`  - ${f}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
