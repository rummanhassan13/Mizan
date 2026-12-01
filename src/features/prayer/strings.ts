/**
 * Feature-local UI copy for the prayer times tab, for the few strings
 * src/i18n does not have. UI copy only, never religious text. The Urdu
 * should be read by a native speaker before release.
 */

export type PrayerUiLanguage = 'en' | 'ur';

const en = {
  logHint: 'Tap a prayer once you have prayed it. Long-press the last one to undo.',
  noSalahTitle: 'Log your prayers here',
  noSalahBody: 'Add the five daily salah as a habit and each prayer you mark drops a marble in your jar.',
  addSalah: 'Add five daily salah',
  restoreSalah: 'Bring back five daily salah',
  inOrderTitle: 'Mark {{prayer}}?',
  inOrderBody: 'Prayers are counted in order here, so marking {{prayer}} also marks {{earlier}}. If you prayed only some of them, mark them one at a time: they fill in from Fajr.',
  markThrough_one: 'Mark {{count}} prayer',
  markThrough_other: 'Mark {{count}} prayers',
  markOne: 'Mark just one',
  excusedNote: 'Salah is paused for your excused days. Nothing is missed and nothing is broken.',
  nextInTomorrow: '{{prayer}} tomorrow in {{time}}',
  nextAt: 'at {{time}}',
  timesUnavailable: 'Prayer times could not be worked out for this place today. A different high-latitude rule in prayer settings may help.',
  rowA11yLogged: '{{prayer}}, {{time}}, prayed',
  rowA11yNotLogged: '{{prayer}}, {{time}}, not logged',
  rowA11yUpcoming: '{{prayer}}, {{time}}, upcoming',
  rowHintLog: 'Marks it as prayed and drops a marble.',
  rowHintUndo: 'Long-press to undo.',
  localTimeNote: 'Times are shown in your phone’s time zone.',
  and: 'and',
} as const;

export type PrayerStringKey = keyof typeof en;

const ur: Record<PrayerStringKey, string> = {
  logHint: 'نماز پڑھ لینے کے بعد اسے تھپتھپائیں۔ واپس لینے کے لیے آخری نماز کو دیر تک دبائیں۔',
  noSalahTitle: 'اپنی نمازیں یہاں درج کریں',
  noSalahBody: 'پانچ وقت کی نماز کو عادت کے طور پر شامل کریں، ہر درج کی گئی نماز آپ کے مرتبان میں ایک گولی ڈالے گی۔',
  addSalah: 'پانچ وقت کی نماز شامل کریں',
  restoreSalah: 'پانچ وقت کی نماز واپس لائیں',
  inOrderTitle: '{{prayer}} درج کریں؟',
  inOrderBody: 'یہاں نمازیں ترتیب سے گنی جاتی ہیں، اس لیے {{prayer}} درج کرنے سے {{earlier}} بھی درج ہو جائیں گی۔ اگر آپ نے ان میں سے کچھ ہی پڑھی ہیں تو ایک ایک کر کے درج کریں: وہ فجر سے بھرتی ہیں۔',
  markThrough_one: '{{count}} نماز درج کریں',
  markThrough_other: '{{count}} نمازیں درج کریں',
  markOne: 'صرف ایک درج کریں',
  excusedNote: 'آپ کے عذر کے دنوں میں نماز موقوف ہے۔ نہ کچھ چھوٹتا ہے، نہ کچھ ٹوٹتا ہے۔',
  nextInTomorrow: '{{prayer}} کل، {{time}} میں',
  nextAt: '{{time}} پر',
  timesUnavailable: 'آج اس جگہ کے اوقاتِ نماز معلوم نہیں ہو سکے۔ نماز کی ترتیبات میں بلند عرض البلد کا کوئی اور اصول مدد کر سکتا ہے۔',
  rowA11yLogged: '{{prayer}}، {{time}}، پڑھ لی',
  rowA11yNotLogged: '{{prayer}}، {{time}}، درج نہیں',
  rowA11yUpcoming: '{{prayer}}، {{time}}، آنے والی',
  rowHintLog: 'اسے پڑھی ہوئی درج کرتا ہے اور ایک گولی ڈالتا ہے۔',
  rowHintUndo: 'واپس لینے کے لیے دیر تک دبائیں۔',
  localTimeNote: 'اوقات آپ کے فون کے ٹائم زون کے مطابق ہیں۔',
  and: 'اور',
};

export const PRAYER_STRINGS: Record<PrayerUiLanguage, Record<PrayerStringKey, string>> = { en, ur };

/** A feature string in `lang`, with `{{name}}` placeholders filled. Falls back to English. */
export function prayerString(
  key: PrayerStringKey,
  lang: PrayerUiLanguage,
  values: Record<string, string | number> = {},
): string {
  const template = PRAYER_STRINGS[lang]?.[key] ?? PRAYER_STRINGS.en[key];
  return template.replace(/\{\{(\w+)\}\}/g, (m, name: string) => (name in values ? String(values[name]) : m));
}

/** "Mark 3 prayers" / "Mark 1 prayer". */
export function markThroughLabel(count: number, lang: PrayerUiLanguage): string {
  return prayerString(count === 1 ? 'markThrough_one' : 'markThrough_other', lang, { count });
}

/** "Fajr", "Fajr and Dhuhr", "Fajr, Dhuhr and Asr". */
export function joinNames(names: readonly string[], lang: PrayerUiLanguage): string {
  if (names.length <= 1) return names[0] ?? '';
  const and = prayerString('and', lang);
  const sep = lang === 'ur' ? '، ' : ', ';
  return `${names.slice(0, -1).join(sep)} ${and} ${names[names.length - 1]}`;
}
