/**
 * Feature-local UI copy for the prayer times tab, for the few strings
 * src/i18n does not have. UI copy only, never religious text. The Urdu
 * should be read by a native speaker before release.
 */

export type PrayerUiLanguage = 'en' | 'ur';

const en = {
  logHint: 'Tap a prayer once you have prayed it. Long-press a prayed one to undo it.',
  noSalahTitle: 'Log your prayers here',
  noSalahBody: 'Add the five daily salah as a habit and each prayer you mark drops a marble in your jar.',
  addSalah: 'Add five daily salah',
  restoreSalah: 'Bring back five daily salah',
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
} as const;

export type PrayerStringKey = keyof typeof en;

const ur: Record<PrayerStringKey, string> = {
  logHint: 'نماز پڑھ لینے کے بعد اسے تھپتھپائیں۔ واپس لینے کے لیے پڑھی ہوئی نماز کو دیر تک دبائیں۔',
  noSalahTitle: 'اپنی نمازیں یہاں درج کریں',
  noSalahBody: 'پانچ وقت کی نماز کو عادت کے طور پر شامل کریں، ہر درج کی گئی نماز آپ کے مرتبان میں ایک گولی ڈالے گی۔',
  addSalah: 'پانچ وقت کی نماز شامل کریں',
  restoreSalah: 'پانچ وقت کی نماز واپس لائیں',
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
