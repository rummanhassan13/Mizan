import type { SlipNote } from './review';

/**
 * Feature-local UI copy for the shelf and the month review: only the few
 * strings src/i18n does not have. UI copy only, never religious text. The
 * Urdu should be read by a native speaker before release.
 *
 * Pure: `shelfString(key, lang)` takes the language explicitly; screens use
 * `useShelfStrings()`, which follows the i18n language.
 */

export type ShelfLanguage = 'en' | 'ur';

const en = {
  awaitingReview: 'Awaiting scholarly review (development build only)',
  emptyNicheMonth: '{{month}}, empty niche',
  currentNicheA11y: '{{label}}, this month’s jar, still filling. Opens the month review.',
  reviewJarA11y: 'Jar for {{label}}, {{count}} marbles.',
  calmFull: 'A full jar, sent ahead.',
  calmSteady: 'A month of steady, quiet steps.',
  calmSteps: 'Every marble here is a step you chose to take.',
  calmHeld: 'You held firm more often than you may remember.',
  calmQuiet: 'A quiet month. The next jar is a fresh start.',
  noMarbles: 'No marbles in this jar yet.',
  categoryA11y: '{{category}}: {{count}} marbles',
  goldOne: '1 gold marble',
  goldOther: '{{count}} gold marbles',
  slipsOneAllPearl: '1 slip, turned to a pearl through tawbah.',
  slipsOneOpen: '1 slip. Tawbah is open whenever you are ready.',
  slipsAllPearls: '{{total}} slips, all turned to pearls through tawbah.',
  slipsSomePearls: '{{total}} slips, {{pearls}} turned to pearls through tawbah.',
  slipsOnePearl: '{{total}} slips, 1 turned to a pearl through tawbah.',
  slipsNoPearls: '{{total}} slips. Tawbah is open whenever you are ready.',
  slipsPrivate: 'Only you see this. It never leaves your phone.',
  invalidTitle: 'This jar could not be found',
  invalidBody: 'It may have been a month with no marbles. Your shelf is just as it should be.',
  backToShelf: 'Back to the shelf',
} as const;

export type ShelfStringKey = keyof typeof en;

const ur: Record<ShelfStringKey, string> = {
  awaitingReview: 'عالم کی نظرثانی باقی ہے (صرف ڈیولپمنٹ بلڈ)',
  emptyNicheMonth: '{{month}}، خالی طاق',
  currentNicheA11y: '{{label}}، اس مہینے کا مرتبان، ابھی بھر رہا ہے۔ ماہانہ جائزہ کھولتا ہے۔',
  reviewJarA11y: '{{label}} کا مرتبان، {{count}} گولیاں۔',
  calmFull: 'ایک بھرا ہوا مرتبان، آگے بھیجا گیا۔',
  calmSteady: 'مستقل، خاموش قدموں کا ایک مہینہ۔',
  calmSteps: 'یہاں ہر گولی ایک قدم ہے جو آپ نے خود اٹھایا۔',
  calmHeld: 'آپ نے جتنا یاد ہے اس سے زیادہ بار خود کو روکا۔',
  calmQuiet: 'ایک خاموش مہینہ۔ اگلا مرتبان ایک نئی شروعات ہے۔',
  noMarbles: 'اس مرتبان میں ابھی کوئی گولی نہیں۔',
  categoryA11y: '{{category}}: {{count}} گولیاں',
  goldOne: '1 سنہری گولی',
  goldOther: '{{count}} سنہری گولیاں',
  slipsOneAllPearl: '1 لغزش، جو توبہ سے موتی بن گئی۔',
  slipsOneOpen: '1 لغزش۔ جب آپ تیار ہوں، توبہ کا دروازہ کھلا ہے۔',
  slipsAllPearls: '{{total}} لغزشیں، سب توبہ سے موتی بن گئیں۔',
  slipsSomePearls: '{{total}} لغزشیں، جن میں سے {{pearls}} توبہ سے موتی بن گئیں۔',
  slipsOnePearl: '{{total}} لغزشیں، جن میں سے 1 توبہ سے موتی بن گئی۔',
  slipsNoPearls: '{{total}} لغزشیں۔ جب آپ تیار ہوں، توبہ کا دروازہ کھلا ہے۔',
  slipsPrivate: 'یہ صرف آپ دیکھتے ہیں۔ یہ کبھی آپ کے فون سے باہر نہیں جاتا۔',
  invalidTitle: 'یہ مرتبان نہیں ملا',
  invalidBody: 'شاید اس مہینے کوئی گولی نہیں تھی۔ آپ کا شیلف بالکل ٹھیک ہے۔',
  backToShelf: 'شیلف پر واپس',
};

export const SHELF_STRINGS: Record<ShelfLanguage, Record<ShelfStringKey, string>> = { en, ur };

/** A feature string in `lang`, with `{{name}}` placeholders filled. Falls back to English. */
export function shelfString(
  key: ShelfStringKey,
  lang: ShelfLanguage,
  values: Record<string, string | number> = {},
): string {
  const template = SHELF_STRINGS[lang]?.[key] ?? SHELF_STRINGS.en[key];
  return template.replace(/\{\{(\w+)\}\}/g, (m, name: string) => (name in values ? String(values[name]) : m));
}

/** "3 gold marbles" / "1 gold marble". */
export function goldLine(count: number, lang: ShelfLanguage): string {
  return shelfString(count === 1 ? 'goldOne' : 'goldOther', lang, { count });
}

/** The private, mercy-first slip line: "4 slips, 3 turned to pearls through tawbah." */
export function slipLine(note: SlipNote, lang: ShelfLanguage): string {
  if (note.total === 1) return shelfString(note.pearls === 1 ? 'slipsOneAllPearl' : 'slipsOneOpen', lang);
  if (note.pearls === note.total) return shelfString('slipsAllPearls', lang, { total: note.total });
  if (note.pearls === 0) return shelfString('slipsNoPearls', lang, { total: note.total });
  if (note.pearls === 1) return shelfString('slipsOnePearl', lang, { total: note.total });
  return shelfString('slipsSomePearls', lang, { total: note.total, pearls: note.pearls });
}
