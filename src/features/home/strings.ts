/**
 * Feature-local UI copy for the jar home, the tawbah sheet and the daily card,
 * for the few strings src/i18n does not have yet. UI copy only: nothing here
 * is religious text. The Urdu should be read by a native speaker.
 *
 * Pure: `homeString(key, lang)` takes the language explicitly; screens use
 * `useHomeStrings()` (./useHomeStrings.ts), which follows the i18n language.
 */

export type HomeLanguage = 'en' | 'ur';

const en = {
  manageHabits: 'Manage habits',
  chipsHint: 'Tap to log. Long-press to undo, or for “I intended”.',
  undone: 'Undone. The marble is back in your hand.',
  intendedHint: 'Drops a small, see-through marble for a deed you meant to do today.',
  editHabit: 'Edit habit',
  niyyah: 'Your niyyah',
  afterSlipHeading: 'A word of hope',
  ramadanConfirmAction: 'Confirm first day',
  ramadanBeganYesterday: 'It began yesterday',
  ramadanConfirmed: 'Hijri dates now follow your local moon sighting.',
  tawbahRepentedTitle: 'Already pearl',
  tawbahRepentedBody: 'You have already made tawbah on this slip, and its marble is a pearl now. There is nothing more to do here.',
  tawbahMissingTitle: 'Nothing to do here',
  tawbahMissingBody: 'This slip is no longer in your jar. You can always come back to tawbah whenever you need it.',
  tawbahBackHome: 'Back to the jar',
  awaitingReview: 'Awaiting scholarly review (development build only)',
  dailyOpen: 'Open today’s reminder',
  dailyShareNote: 'Only the text and its reference are shared.',
  sealedA11y: 'The jar for {{label}} is being sealed and placed on the shelf.',
  chipMoreLabel: 'More options',
  chipMoreHint: 'Long-press for your niyyah, “I intended” and editing the habit.',
  salahLogged: '{{prayer}} marked as prayed.',
} as const;

export type HomeStringKey = keyof typeof en;

const ur: Record<HomeStringKey, string> = {
  manageHabits: 'عادات کا انتظام',
  chipsHint: 'درج کرنے کے لیے تھپتھپائیں۔ واپس لینے یا ”نیت تھی“ کے لیے دیر تک دبائیں۔',
  undone: 'واپس لے لیا۔ گولی پھر آپ کے ہاتھ میں ہے۔',
  intendedHint: 'اس نیکی کے لیے ایک چھوٹی، شفاف گولی جس کا آج آپ نے ارادہ کیا تھا۔',
  editHabit: 'عادت میں ترمیم',
  niyyah: 'آپ کی نیت',
  afterSlipHeading: 'امید کی ایک بات',
  ramadanConfirmAction: 'پہلے دن کی تصدیق کریں',
  ramadanBeganYesterday: 'کل سے شروع ہوا',
  ramadanConfirmed: 'ہجری تاریخیں اب آپ کی مقامی رؤیتِ ہلال کے مطابق ہیں۔',
  tawbahRepentedTitle: 'پہلے ہی موتی',
  tawbahRepentedBody: 'آپ اس لغزش پر پہلے ہی توبہ کر چکے ہیں اور اس کی گولی اب موتی ہے۔ یہاں مزید کچھ کرنے کی ضرورت نہیں۔',
  tawbahMissingTitle: 'یہاں کچھ باقی نہیں',
  tawbahMissingBody: 'یہ لغزش اب آپ کے مرتبان میں نہیں ہے۔ جب بھی ضرورت ہو، توبہ کی طرف لوٹ سکتے ہیں۔',
  tawbahBackHome: 'مرتبان پر واپس',
  awaitingReview: 'عالم کی نظرثانی باقی ہے (صرف ڈیولپمنٹ بلڈ)',
  dailyOpen: 'آج کی یاد دہانی کھولیں',
  dailyShareNote: 'صرف متن اور اس کا حوالہ شیئر ہوتا ہے۔',
  sealedA11y: '{{label}} کا مرتبان بند ہو کر شیلف پر رکھا جا رہا ہے۔',
  chipMoreLabel: 'مزید اختیارات',
  chipMoreHint: 'اپنی نیت، ”نیت تھی“ اور عادت میں ترمیم کے لیے دیر تک دبائیں۔',
  salahLogged: '{{prayer}} ادا شدہ درج ہو گئی۔',
};

export const HOME_STRINGS: Record<HomeLanguage, Record<HomeStringKey, string>> = { en, ur };

/** A feature string in `lang`, with `{{name}}` placeholders filled. Falls back to English. */
export function homeString(
  key: HomeStringKey,
  lang: HomeLanguage,
  values: Record<string, string | number> = {},
): string {
  const template = HOME_STRINGS[lang]?.[key] ?? HOME_STRINGS.en[key];
  return template.replace(/\{\{(\w+)\}\}/g, (m, name: string) =>
    name in values ? String(values[name]) : m,
  );
}
