import { CalculationMethod } from 'adhan';
import type { CalcMethod, PrayerName, PrayerSettings } from './times';

/**
 * Display names and picker lists for prayer settings. The method in use is
 * always shown to the user, so every choice here has a plain-language label
 * in English and Urdu. Labels describe; they never rule.
 */

export type PrayerLanguage = 'en' | 'ur';
export type AsrMethod = PrayerSettings['asr'];
export type HighLatitudeRuleKey = PrayerSettings['highLatitudeRule'];

export interface MethodInfo {
  key: CalcMethod;
  /** Full name, e.g. "University of Islamic Sciences, Karachi". */
  name: string;
  /** Short name for tight spaces, e.g. "Karachi". */
  shortName: string;
  /** Where the method is commonly used. */
  region: string;
  /** Angles or intervals, e.g. "Fajr 18°, Isha 18°". Derived from adhan's parameters. */
  detail: string;
}

interface MethodText {
  name: string;
  shortName: string;
  region: string;
}

const METHOD_TEXT: Record<PrayerLanguage, Record<CalcMethod, MethodText>> = {
  en: {
    MuslimWorldLeague: { name: 'Muslim World League', shortName: 'MWL', region: 'Europe, Far East, parts of America' },
    Egyptian: { name: 'Egyptian General Authority of Survey', shortName: 'Egypt', region: 'Africa, Syria, Lebanon, Malaysia' },
    Karachi: { name: 'University of Islamic Sciences, Karachi', shortName: 'Karachi', region: 'Pakistan, India, Bangladesh, Afghanistan' },
    UmmAlQura: { name: 'Umm al-Qura University, Makkah', shortName: 'Umm al-Qura', region: 'Saudi Arabia' },
    Dubai: { name: 'Dubai', shortName: 'Dubai', region: 'United Arab Emirates' },
    MoonsightingCommittee: { name: 'Moonsighting Committee Worldwide', shortName: 'Moonsighting Committee', region: 'UK and other high latitudes' },
    NorthAmerica: { name: 'Islamic Society of North America (ISNA)', shortName: 'ISNA', region: 'United States, Canada' },
    Kuwait: { name: 'Kuwait', shortName: 'Kuwait', region: 'Kuwait' },
    Qatar: { name: 'Qatar', shortName: 'Qatar', region: 'Qatar' },
    Singapore: { name: 'Majlis Ugama Islam Singapura', shortName: 'Singapore', region: 'Singapore, Malaysia, Indonesia' },
    Tehran: { name: 'Institute of Geophysics, University of Tehran', shortName: 'Tehran', region: 'Iran' },
    Turkey: { name: 'Diyanet İşleri Başkanlığı, Turkey', shortName: 'Diyanet', region: 'Turkey' },
    Other: { name: 'Custom', shortName: 'Custom', region: 'Set your own adjustments' },
  },
  ur: {
    MuslimWorldLeague: { name: 'رابطہ عالم اسلامی', shortName: 'رابطہ عالم اسلامی', region: 'یورپ، مشرق بعید، امریکہ کے کچھ حصے' },
    Egyptian: { name: 'مصری جنرل اتھارٹی آف سروے', shortName: 'مصر', region: 'افریقہ، شام، لبنان، ملائیشیا' },
    Karachi: { name: 'جامعہ علوم اسلامیہ، کراچی', shortName: 'کراچی', region: 'پاکستان، بھارت، بنگلہ دیش، افغانستان' },
    UmmAlQura: { name: 'ام القریٰ یونیورسٹی، مکہ', shortName: 'ام القریٰ', region: 'سعودی عرب' },
    Dubai: { name: 'دبئی', shortName: 'دبئی', region: 'متحدہ عرب امارات' },
    MoonsightingCommittee: { name: 'مون سائٹنگ کمیٹی ورلڈ وائیڈ', shortName: 'مون سائٹنگ کمیٹی', region: 'برطانیہ اور بلند عرض البلد' },
    NorthAmerica: { name: 'اسلامک سوسائٹی آف نارتھ امریکہ (ISNA)', shortName: 'ISNA', region: 'امریکہ، کینیڈا' },
    Kuwait: { name: 'کویت', shortName: 'کویت', region: 'کویت' },
    Qatar: { name: 'قطر', shortName: 'قطر', region: 'قطر' },
    Singapore: { name: 'مجلس اگاما اسلام سنگاپورا', shortName: 'سنگاپور', region: 'سنگاپور، ملائیشیا، انڈونیشیا' },
    Tehran: { name: 'انسٹی ٹیوٹ آف جیو فزکس، تہران یونیورسٹی', shortName: 'تہران', region: 'ایران' },
    Turkey: { name: 'دیانت، ترکی', shortName: 'دیانت', region: 'ترکی' },
    Other: { name: 'اپنی مرضی', shortName: 'اپنی مرضی', region: 'اپنی ترامیم خود رکھیں' },
  },
};

/** Methods offered in the picker, in display order. `Other` (0° angles) is left out. */
export const METHOD_ORDER: readonly CalcMethod[] = [
  'Karachi',
  'MuslimWorldLeague',
  'NorthAmerica',
  'MoonsightingCommittee',
  'UmmAlQura',
  'Dubai',
  'Egyptian',
  'Kuwait',
  'Qatar',
  'Singapore',
  'Turkey',
  'Tehran',
];

/** "Fajr 18°, Isha 18°" or "Fajr 18.5°, Isha 90 min after Maghrib", from adhan's own parameters. */
export function methodDetail(method: CalcMethod, language: PrayerLanguage = 'en'): string {
  const p = CalculationMethod[method]();
  const fajr = language === 'ur' ? `فجر ${p.fajrAngle}°` : `Fajr ${p.fajrAngle}°`;
  let isha: string;
  if (p.ishaInterval > 0) {
    isha =
      language === 'ur'
        ? `عشاء مغرب کے ${p.ishaInterval} منٹ بعد`
        : `Isha ${p.ishaInterval} min after Maghrib`;
  } else {
    isha = language === 'ur' ? `عشاء ${p.ishaAngle}°` : `Isha ${p.ishaAngle}°`;
  }
  return `${fajr}${language === 'ur' ? '، ' : ', '}${isha}`;
}

/** Everything the UI shows about one calculation method. */
export function methodInfo(method: CalcMethod, language: PrayerLanguage = 'en'): MethodInfo {
  const t = METHOD_TEXT[language][method];
  return { key: method, ...t, detail: methodDetail(method, language) };
}

/** Full display name, e.g. "University of Islamic Sciences, Karachi". */
export function methodName(method: CalcMethod, language: PrayerLanguage = 'en'): string {
  return METHOD_TEXT[language][method].name;
}

/** The methods for a picker, in display order. */
export function methodOptions(language: PrayerLanguage = 'en'): MethodInfo[] {
  return METHOD_ORDER.map((m) => methodInfo(m, language));
}

export interface OptionLabel<K extends string> {
  key: K;
  label: string;
  description: string;
}

const ASR_LABELS: Record<PrayerLanguage, Record<AsrMethod, Omit<OptionLabel<AsrMethod>, 'key'>>> = {
  en: {
    standard: { label: 'Standard', description: "Shafi'i, Maliki and Hanbali: shadow equals the object's length" },
    hanafi: { label: 'Hanafi', description: "Shadow twice the object's length; Asr starts later" },
  },
  ur: {
    standard: { label: 'جمہور', description: 'شافعی، مالکی اور حنبلی: سایہ ایک مثل' },
    hanafi: { label: 'حنفی', description: 'سایہ دو مثل؛ عصر کا وقت بعد میں شروع ہوتا ہے' },
  },
};

const ASR_ORDER: readonly AsrMethod[] = ['standard', 'hanafi'];

/** Asr method options for a picker. */
export function asrOptions(language: PrayerLanguage = 'en'): OptionLabel<AsrMethod>[] {
  return ASR_ORDER.map((key) => ({ key, ...ASR_LABELS[language][key] }));
}

/** Short label for the Asr method in use, e.g. "Hanafi". */
export function asrLabel(asr: AsrMethod, language: PrayerLanguage = 'en'): string {
  return ASR_LABELS[language][asr].label;
}

const HIGH_LAT_LABELS: Record<
  PrayerLanguage,
  Record<HighLatitudeRuleKey, Omit<OptionLabel<HighLatitudeRuleKey>, 'key'>>
> = {
  en: {
    recommended: { label: 'Automatic', description: 'Picks a rule from your latitude' },
    middleofthenight: { label: 'Middle of the night', description: 'Fajr no earlier and Isha no later than the middle of the night' },
    seventhofthenight: { label: 'One-seventh of the night', description: 'Fajr in the last seventh of the night, Isha in the first seventh' },
    twilightangle: { label: 'Twilight angle', description: 'A share of the night based on the Fajr and Isha angles' },
  },
  ur: {
    recommended: { label: 'خودکار', description: 'آپ کے عرض البلد کے مطابق اصول چنتا ہے' },
    middleofthenight: { label: 'نصف شب', description: 'فجر نصف شب سے پہلے نہیں اور عشاء نصف شب کے بعد نہیں' },
    seventhofthenight: { label: 'رات کا ساتواں حصہ', description: 'فجر رات کے آخری ساتویں حصے میں، عشاء پہلے ساتویں حصے میں' },
    twilightangle: { label: 'زاویۂ شفق', description: 'فجر اور عشاء کے زاویوں کے مطابق رات کا حصہ' },
  },
};

const HIGH_LAT_ORDER: readonly HighLatitudeRuleKey[] = [
  'recommended',
  'middleofthenight',
  'seventhofthenight',
  'twilightangle',
];

/** High-latitude rule options for a picker. */
export function highLatitudeOptions(language: PrayerLanguage = 'en'): OptionLabel<HighLatitudeRuleKey>[] {
  return HIGH_LAT_ORDER.map((key) => ({ key, ...HIGH_LAT_LABELS[language][key] }));
}

/** Short label for a high-latitude rule, e.g. "Middle of the night". */
export function highLatitudeLabel(rule: HighLatitudeRuleKey, language: PrayerLanguage = 'en'): string {
  return HIGH_LAT_LABELS[language][rule].label;
}

const PRAYER_NAMES: Record<PrayerLanguage, Record<PrayerName | 'sunrise' | 'jumuah', string>> = {
  en: { fajr: 'Fajr', sunrise: 'Sunrise', dhuhr: 'Dhuhr', jumuah: "Jumu'ah", asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' },
  ur: { fajr: 'فجر', sunrise: 'طلوعِ آفتاب', dhuhr: 'ظہر', jumuah: 'جمعہ', asr: 'عصر', maghrib: 'مغرب', isha: 'عشاء' },
};

/**
 * Display name of a prayer. Pass `friday: true` to show Dhuhr as Jumu'ah.
 */
export function prayerName(
  name: PrayerName | 'sunrise',
  language: PrayerLanguage = 'en',
  options: { friday?: boolean } = {},
): string {
  if (name === 'dhuhr' && options.friday) return PRAYER_NAMES[language].jumuah;
  return PRAYER_NAMES[language][name];
}

/** One line for the prayer screen: "University of Islamic Sciences, Karachi · Hanafi Asr". */
export function methodSummary(s: PrayerSettings, language: PrayerLanguage = 'en'): string {
  const asr = language === 'ur' ? `عصر: ${asrLabel(s.asr, 'ur')}` : `${asrLabel(s.asr)} Asr`;
  return `${methodName(s.method, language)} · ${asr}`;
}
