import type { AppLanguage } from '../../i18n/rtl';
import { fillTemplate, type TemplateVars } from '../common';

/**
 * Settings copy the shared i18n resources don't have yet (everything else uses
 * `settings.*`, `common.*`, `onboarding.*` keys). English and Urdu side by side.
 * Plain UI copy only: never religious text.
 *
 * TODO(integration): fold these into src/i18n/resources under `settings.*`.
 */
const en = {
  // Main screen
  languageRestartNote: 'Switching between English and Urdu flips the layout, so Mizan restarts to finish.',
  restartFailed: 'Please close and reopen Mizan to finish switching language.',
  nameHint: 'Only used to greet you. Stays on this phone.',
  prayerSettingsLink: 'Prayer time settings',
  prayerSettingsHint: 'Method, Asr, high latitude, minute adjustments',
  remindersLink: 'Reminders and Sunnah nudges',
  remindersOn: '{{count}} on',
  remindersAllOff: 'All off',
  excusedOnNow: 'On now',
  excusedEndsTodayValue: 'Ends today',
  habitsLink: 'Your habits',
  habitsLinkHint: 'Add, edit, reorder or archive',
  privacyMore: 'Slips, tawbah and excused-day reasons never leave this phone and never appear on anything you share. Backups are encrypted with your passphrase before they leave the app.',
  methodInUse: 'Prayer method in use',
  contentReviewed: 'Every ayah, hadith and dua in this version carries its reference and has been checked by a qualified reviewer.',
  contentPending: 'Every ayah, hadith and dua carries its reference and grading, and is checked by a qualified reviewer before release ({{approved}} of {{total}} so far).',
  reportIssueHint: 'Opens a page where you can tell us what looks wrong. Nothing about you or your habits is sent.',
  linkFailed: 'Couldn’t open the link. Please try again later.',

  // Location
  locationCurrent: 'Current location',
  locationBlocked: 'Location access is off for Mizan. You can allow it in system settings, or search for your city.',
  locationUnavailable: 'Couldn’t find your location just now. Try again, or search for your city.',
  openSystemSettings: 'Open system settings',
  suggestTitle: 'Use the usual method for {{country}}?',
  suggestBody: '{{method}}, {{asr}} Asr. You can change it any time in prayer settings.',
  suggestKeep: 'Keep mine',
  suggestUse: 'Use it',
  locationSaved: 'Location updated: {{place}}',
  removeLocation: 'Remove location',
  removeLocationHint: 'Prayer times and reminders pause until you set it again.',

  // Prayer
  previewTitle: 'Today with these settings',
  previewNoLocation: 'Set your location to see today’s times here.',
  adjustFor: 'Adjust {{prayer}}',
  resetAdjustments: 'Reset all to 0',
  methodChoiceNote: 'Methods differ in how they read twilight. Choose the one your local masjid follows.',
  highLatHintLong: 'Only matters far from the equator, where twilight can last all night in summer.',

  // Notifications
  remindersTitle: 'Reminders',
  prayerSection: 'Prayer',
  habitsSection: 'Habits',
  ramadanSection: 'Ramadan',
  headsUpValue: '{{count}} min before',
  permissionOff: 'Notifications are off for Mizan, so reminders can’t arrive. You can allow them in system settings.',
  permissionAsk: 'Reminders need notification permission.',
  exactAlarms: 'Allow exact reminder times',
  exactAlarmsHint: 'Without this, Android may deliver prayer reminders a few minutes late.',
  sunnahIntro: 'Each nudge is optional and stays off until you turn it on.',
  quietHoursEmpty: 'Start and end are the same, so quiet hours have no effect.',

  // Excused days
  excusedStreaks: 'Streaks don’t break and nothing drops for paused habits.',
  excusedReminders: 'Reminders for paused habits stop until you end the period.',
  excusedPrivate: 'Only you can see this. It never leaves the phone and never appears on anything shared.',
  excusedPausing: 'Pausing: {{scope}}',
  excusedLength: 'Day {{count}}',
  excusedDeleteTitle: 'Delete this period?',
  excusedDeleteBody: 'Those days will count as ordinary days again, which can change streaks in that month.',
  excusedEnded: 'Excused period ended.',
  excusedEndsToday: 'Ends today',
  excusedEndsTodayNote: 'Today still counts as excused. From tomorrow your habits count as usual.',
  excusedResume: 'Keep it going',
  excusedResumed: 'Excused period resumed.',

  // App lock
  lockOnStatus: 'App lock is on',
  lockOffStatus: 'App lock is off',
  lockTurnOff: 'Turn off app lock',
  lockVerify: 'Enter your current PIN',
  lockSaved: 'PIN saved. Mizan will ask for it when it opens.',
  lockRemoved: 'App lock is off.',
  lockInvalid: 'A PIN is 4 to 6 digits.',
  lockTimeout: 'Lock again after',
  lockImmediately: 'Leaving the app',
  lockAfterMinutes_one: '{{count}} minute away',
  lockAfterMinutes_other: '{{count}} minutes away',
  lockBiometricFailed: 'Couldn’t confirm it was you, so biometric unlock stays off.',
  lockPinPrivacy: 'The PIN itself is never stored, only a scrambled check of it, kept in the phone’s secure storage.',
  lockNeedsPin: 'Set a PIN first. Fingerprint or face unlock works alongside it.',
  lockError: 'Something went wrong saving the lock. Please try again.',

  // Backup
  exportSection: 'Make a backup',
  importSection: 'Restore a backup',
  strength: 'Strength: {{level}}',
  strengthWeak: 'weak, add a word or two',
  strengthFair: 'fair',
  strengthStrong: 'strong',
  passphraseTip: 'A few unrelated words make a strong passphrase that’s easy to remember.',
  exportSaveTip: 'Save the file somewhere only you can reach, such as your own cloud drive.',
  showPassphrase: 'Show passphrase',
  hidePassphrase: 'Hide passphrase',
  pickFile: 'Choose backup file',
  pickedFile: 'File: {{name}}',
  restoreTitle: 'Replace everything on this phone?',
  restoreBody: 'Your current habits, jars and settings will be replaced by the backup. This can’t be undone.',
  restoreAction: 'Replace and restore',
  errorNewerVersion: 'This backup was made by a newer version of Mizan. Update the app and try again.',
  errorDamaged: 'This backup file is damaged and can’t be opened.',
  errorUnreadable: 'This file couldn’t be opened. Try choosing it again.',
  errorShare: 'Sharing isn’t available on this phone, so the backup couldn’t be saved.',
  errorInvalidData: 'The file opened, but its contents aren’t a Mizan backup. Nothing was changed.',
  errorUnknown: 'Something went wrong. Nothing on this phone was changed.',
  restoredLockNote: 'Your app lock PIN stays as it was on this phone.',

  // Delete everything
  deleteWhat: 'This removes from this phone:',
  deleteItemHabits: 'All habits, logs and tawbah history',
  deleteItemJars: 'Every jar on your shelf',
  deleteItemSettings: 'Settings, location, app lock and reminders',
  deleteBackupFirst: 'Make a backup first',
  deleteContinue: 'Continue',
  deleteFinal: 'Delete everything now',
  deleting: 'Deleting…',
  deleteFailed: 'Something went wrong while deleting. Please try again.',

  // Privacy policy (plain language)
  privacyPolicyHint: 'What Mizan keeps, where, and who can see it',
  privacyPolicyIntro: 'Mizan holds a record of your worship and your slips, so it is built to keep that record with you. In plain words:',
  privacyPolicyAccount: 'There is no account and there are no ads. Mizan never asks who you are.',
  privacyPolicyStorage: 'Your habits, logs, jars, slips, tawbah and excused days are stored in the app on this phone. Mizan has no server of its own that receives them.',
  privacyPolicyNoAnalytics: 'Mizan sends no analytics about your habits.',
  privacyPolicyLocation: 'Your location is used only to work out prayer times. If you use the phone’s location, the phone’s own place lookup may name your city; you can pick a city from the list instead.',
  privacyPolicyReminders: 'Reminders are scheduled on this phone. Nothing is sent to a server to deliver them.',
  privacyPolicySharing: 'Slips, tawbah and excused-day reasons never appear on anything you share.',
  privacyPolicyBackups: 'Backups are encrypted with your passphrase before they leave the app. Without the passphrase they cannot be read.',
  privacyPolicyReport: 'Reporting a problem opens a web page in your browser. Only what you choose to write there is sent.',
  privacyPolicyDelete: 'Delete everything (in Settings) removes all of it from this phone at once. Uninstalling the app removes it too.',
} as const;

type Key = keyof typeof en;

const ur: Record<Key, string> = {
  languageRestartNote: 'انگریزی اور اردو کے درمیان تبدیلی سے ترتیب کی سمت بدل جاتی ہے، اس لیے میزان دوبارہ شروع ہوگا۔',
  restartFailed: 'زبان کی تبدیلی مکمل کرنے کے لیے براہ کرم میزان بند کر کے دوبارہ کھولیں۔',
  nameHint: 'صرف آپ کو سلام کرنے کے لیے۔ اسی فون پر رہتا ہے۔',
  prayerSettingsLink: 'نماز کے اوقات کی ترتیبات',
  prayerSettingsHint: 'طریقہ، عصر، بلند عرض بلد، منٹوں کی تبدیلی',
  remindersLink: 'یاد دہانیاں اور سنت کی یاد دہانیاں',
  remindersOn: '{{count}} آن',
  remindersAllOff: 'سب بند',
  excusedOnNow: 'ابھی جاری',
  excusedEndsTodayValue: 'آج ختم',
  habitsLink: 'آپ کی عادتیں',
  habitsLinkHint: 'شامل کریں، ترمیم کریں، ترتیب دیں یا محفوظ کریں',
  privacyMore: 'لغزشیں، توبہ اور رخصت کے دنوں کی وجوہات کبھی اس فون سے باہر نہیں جاتیں اور کسی شیئر کی گئی چیز پر نظر نہیں آتیں۔ بیک اپ ایپ سے نکلنے سے پہلے آپ کے پاس فریز سے خفیہ کیے جاتے ہیں۔',
  methodInUse: 'نماز کا رائج طریقہ',
  contentReviewed: 'اس ورژن کی ہر آیت، حدیث اور دعا حوالے کے ساتھ ہے اور ایک مستند جائزہ کار نے اسے دیکھ لیا ہے۔',
  contentPending: 'ہر آیت، حدیث اور دعا حوالے اور درجے کے ساتھ ہے، اور اجرا سے پہلے ایک مستند جائزہ کار اسے دیکھتا ہے (اب تک {{total}} میں سے {{approved}})۔',
  reportIssueHint: 'ایک صفحہ کھلے گا جہاں آپ بتا سکتے ہیں کہ کیا غلط لگتا ہے۔ آپ یا آپ کی عادتوں کے بارے میں کچھ نہیں بھیجا جاتا۔',
  linkFailed: 'لنک نہیں کھل سکا۔ براہ کرم بعد میں کوشش کریں۔',

  locationCurrent: 'موجودہ مقام',
  locationBlocked: 'میزان کے لیے مقام کی اجازت بند ہے۔ آپ سسٹم کی ترتیبات میں اجازت دے سکتے ہیں، یا اپنا شہر تلاش کریں۔',
  locationUnavailable: 'ابھی آپ کا مقام نہیں مل سکا۔ دوبارہ کوشش کریں، یا اپنا شہر تلاش کریں۔',
  openSystemSettings: 'سسٹم کی ترتیبات کھولیں',
  suggestTitle: '{{country}} کا عام طریقہ استعمال کریں؟',
  suggestBody: '{{method}}، {{asr}} عصر۔ آپ اسے کسی بھی وقت نماز کی ترتیبات میں بدل سکتے ہیں۔',
  suggestKeep: 'اپنا رکھیں',
  suggestUse: 'استعمال کریں',
  locationSaved: 'مقام تبدیل ہو گیا: {{place}}',
  removeLocation: 'مقام ہٹائیں',
  removeLocationHint: 'دوبارہ مقام طے کرنے تک نماز کے اوقات اور یاد دہانیاں رک جائیں گی۔',

  previewTitle: 'ان ترتیبات کے ساتھ آج کے اوقات',
  previewNoLocation: 'آج کے اوقات یہاں دیکھنے کے لیے اپنا مقام طے کریں۔',
  adjustFor: '{{prayer}} میں تبدیلی',
  resetAdjustments: 'سب کو 0 کریں',
  methodChoiceNote: 'طریقے شفق کو مختلف انداز سے لیتے ہیں۔ وہ طریقہ چنیں جس پر آپ کی مقامی مسجد چلتی ہے۔',
  highLatHintLong: 'یہ صرف خط استوا سے دور اہم ہے، جہاں گرمیوں میں شفق ساری رات رہ سکتی ہے۔',

  remindersTitle: 'یاد دہانیاں',
  prayerSection: 'نماز',
  habitsSection: 'عادتیں',
  ramadanSection: 'رمضان',
  headsUpValue: '{{count}} منٹ پہلے',
  permissionOff: 'میزان کے لیے اطلاعات بند ہیں، اس لیے یاد دہانیاں نہیں آ سکتیں۔ آپ سسٹم کی ترتیبات میں اجازت دے سکتے ہیں۔',
  permissionAsk: 'یاد دہانیوں کے لیے اطلاعات کی اجازت درکار ہے۔',
  exactAlarms: 'یاد دہانیوں کو عین وقت پر آنے دیں',
  exactAlarmsHint: 'اس کے بغیر اینڈرائیڈ نماز کی یاد دہانیاں چند منٹ دیر سے دے سکتا ہے۔',
  sunnahIntro: 'ہر یاد دہانی اختیاری ہے اور آن کرنے تک بند رہتی ہے۔',
  quietHoursEmpty: 'شروع اور اختتام ایک ہی وقت ہے، اس لیے خاموش اوقات کا کوئی اثر نہیں۔',

  excusedStreaks: 'رکی ہوئی عادتوں کا تسلسل نہیں ٹوٹتا اور کوئی گولی نہیں گرتی۔',
  excusedReminders: 'رکی ہوئی عادتوں کی یاد دہانیاں مدت ختم ہونے تک بند رہتی ہیں۔',
  excusedPrivate: 'یہ صرف آپ دیکھ سکتے ہیں۔ یہ کبھی اس فون سے باہر نہیں جاتا اور کسی شیئر پر نظر نہیں آتا۔',
  excusedPausing: 'روکا گیا: {{scope}}',
  excusedLength: 'دن {{count}}',
  excusedDeleteTitle: 'یہ مدت مٹا دیں؟',
  excusedDeleteBody: 'وہ دن دوبارہ عام دن شمار ہوں گے، جس سے اس مہینے کا تسلسل بدل سکتا ہے۔',
  excusedEnded: 'رخصت کی مدت ختم ہو گئی۔',
  excusedEndsToday: 'آج ختم ہو رہی ہے',
  excusedEndsTodayNote: 'آج کا دن ابھی رخصت میں شمار ہے۔ کل سے آپ کی عادتیں معمول کے مطابق شمار ہوں گی۔',
  excusedResume: 'جاری رکھیں',
  excusedResumed: 'رخصت کی مدت دوبارہ جاری ہو گئی۔',

  lockOnStatus: 'ایپ لاک آن ہے',
  lockOffStatus: 'ایپ لاک بند ہے',
  lockTurnOff: 'ایپ لاک بند کریں',
  lockVerify: 'اپنا موجودہ پن درج کریں',
  lockSaved: 'پن محفوظ ہو گیا۔ میزان کھلتے وقت یہ پوچھے گا۔',
  lockRemoved: 'ایپ لاک بند ہے۔',
  lockInvalid: 'پن 4 سے 6 ہندسوں کا ہوتا ہے۔',
  lockTimeout: 'دوبارہ لاک کب ہو',
  lockImmediately: 'ایپ سے نکلتے ہی',
  lockAfterMinutes_one: '{{count}} منٹ دور رہنے پر',
  lockAfterMinutes_other: '{{count}} منٹ دور رہنے پر',
  lockBiometricFailed: 'تصدیق نہیں ہو سکی، اس لیے بایومیٹرک ان لاک بند رہے گا۔',
  lockPinPrivacy: 'پن خود کبھی محفوظ نہیں ہوتا، صرف اس کی ایک خفیہ جانچ فون کے محفوظ اسٹوریج میں رکھی جاتی ہے۔',
  lockNeedsPin: 'پہلے پن مقرر کریں۔ فنگر پرنٹ یا چہرے سے ان لاک اس کے ساتھ کام کرتا ہے۔',
  lockError: 'لاک محفوظ کرتے ہوئے کچھ غلط ہو گیا۔ براہ کرم دوبارہ کوشش کریں۔',

  exportSection: 'بیک اپ بنائیں',
  importSection: 'بیک اپ بحال کریں',
  strength: 'مضبوطی: {{level}}',
  strengthWeak: 'کمزور، ایک دو لفظ اور شامل کریں',
  strengthFair: 'درمیانی',
  strengthStrong: 'مضبوط',
  passphraseTip: 'چند غیر متعلق الفاظ ایک مضبوط اور یاد رکھنے میں آسان پاس فریز بناتے ہیں۔',
  exportSaveTip: 'فائل ایسی جگہ محفوظ کریں جہاں صرف آپ پہنچ سکیں، جیسے آپ کی اپنی کلاؤڈ ڈرائیو۔',
  showPassphrase: 'پاس فریز دکھائیں',
  hidePassphrase: 'پاس فریز چھپائیں',
  pickFile: 'بیک اپ فائل چنیں',
  pickedFile: 'فائل: {{name}}',
  restoreTitle: 'اس فون پر سب کچھ بدل دیں؟',
  restoreBody: 'آپ کی موجودہ عادتیں، مرتبان اور ترتیبات بیک اپ سے بدل دی جائیں گی۔ یہ واپس نہیں ہو سکتا۔',
  restoreAction: 'بدلیں اور بحال کریں',
  errorNewerVersion: 'یہ بیک اپ میزان کے نئے ورژن سے بنا ہے۔ ایپ اپ ڈیٹ کر کے دوبارہ کوشش کریں۔',
  errorDamaged: 'یہ بیک اپ فائل خراب ہے اور کھل نہیں سکتی۔',
  errorUnreadable: 'یہ فائل نہیں کھل سکی۔ اسے دوبارہ چن کر دیکھیں۔',
  errorShare: 'اس فون پر شیئر کرنے کی سہولت نہیں، اس لیے بیک اپ محفوظ نہیں ہو سکا۔',
  errorInvalidData: 'فائل کھل گئی، لیکن اس کا مواد میزان کا بیک اپ نہیں۔ کچھ تبدیل نہیں ہوا۔',
  errorUnknown: 'کچھ غلط ہو گیا۔ اس فون پر کچھ تبدیل نہیں ہوا۔',
  restoredLockNote: 'آپ کا ایپ لاک پن اس فون پر پہلے جیسا ہی رہے گا۔',

  deleteWhat: 'یہ اس فون سے ہٹا دے گا:',
  deleteItemHabits: 'تمام عادتیں، اندراجات اور توبہ کی تاریخ',
  deleteItemJars: 'آپ کی شیلف کا ہر مرتبان',
  deleteItemSettings: 'ترتیبات، مقام، ایپ لاک اور یاد دہانیاں',
  deleteBackupFirst: 'پہلے بیک اپ بنائیں',
  deleteContinue: 'آگے بڑھیں',
  deleteFinal: 'ابھی سب کچھ مٹا دیں',
  deleting: 'مٹایا جا رہا ہے…',
  deleteFailed: 'مٹاتے ہوئے کچھ غلط ہو گیا۔ براہ کرم دوبارہ کوشش کریں۔',

  privacyPolicyHint: 'میزان کیا رکھتا ہے، کہاں، اور اسے کون دیکھ سکتا ہے',
  privacyPolicyIntro: 'میزان آپ کی عبادت اور لغزشوں کا ریکارڈ رکھتا ہے، اس لیے اسے اس طرح بنایا گیا ہے کہ یہ ریکارڈ آپ ہی کے پاس رہے۔ سادہ الفاظ میں:',
  privacyPolicyAccount: 'نہ کوئی اکاؤنٹ ہے نہ اشتہار۔ میزان کبھی نہیں پوچھتا کہ آپ کون ہیں۔',
  privacyPolicyStorage: 'آپ کی عادتیں، اندراجات، مرتبان، لغزشیں، توبہ اور رخصت کے دن اسی فون پر ایپ میں محفوظ رہتے ہیں۔ میزان کا اپنا کوئی سرور نہیں جو انہیں وصول کرے۔',
  privacyPolicyNoAnalytics: 'میزان آپ کی عادتوں کے بارے میں کوئی تجزیاتی معلومات نہیں بھیجتا۔',
  privacyPolicyLocation: 'آپ کا مقام صرف نماز کے اوقات نکالنے کے لیے استعمال ہوتا ہے۔ اگر آپ فون کا مقام استعمال کریں تو فون کی اپنی سروس آپ کے شہر کا نام تلاش کر سکتی ہے؛ اس کے بجائے آپ فہرست سے شہر چن سکتے ہیں۔',
  privacyPolicyReminders: 'یاد دہانیاں اسی فون پر طے ہوتی ہیں۔ انہیں پہنچانے کے لیے کسی سرور کو کچھ نہیں بھیجا جاتا۔',
  privacyPolicySharing: 'لغزشیں، توبہ اور رخصت کی وجوہات کسی بھی شیئر کی گئی چیز پر کبھی نظر نہیں آتیں۔',
  privacyPolicyBackups: 'بیک اپ ایپ سے نکلنے سے پہلے آپ کے پاس فریز سے خفیہ کیے جاتے ہیں۔ پاس فریز کے بغیر انہیں پڑھا نہیں جا سکتا۔',
  privacyPolicyReport: 'مسئلے کی اطلاع دینے سے آپ کے براؤزر میں ایک صفحہ کھلتا ہے۔ صرف وہی بھیجا جاتا ہے جو آپ وہاں لکھنا چاہیں۔',
  privacyPolicyDelete: '«سب کچھ مٹا دیں» (ترتیبات میں) یہ سب کچھ ایک ساتھ اس فون سے ہٹا دیتا ہے۔ ایپ ان انسٹال کرنے سے بھی یہ ہٹ جاتا ہے۔',
};

const TABLE: Record<AppLanguage, Record<Key, string>> = { en, ur };

export type SettingsStringKey = Key;
export type StringVars = TemplateVars;
export { fillTemplate };

/**
 * Feature string in a given language. Keys with `_one`/`_other` variants are
 * looked up by their base name with a `count` var.
 */
export function settingsString(language: AppLanguage, key: Key | PluralBase, vars?: StringVars): string {
  const table = TABLE[language];
  let k = key as Key;
  if (!(key in en) && vars && typeof vars.count === 'number') k = `${key}_${vars.count === 1 ? 'one' : 'other'}` as Key;
  return fillTemplate(table[k] ?? en[k] ?? String(key), vars);
}

type PluralBase = Key extends infer K ? (K extends `${infer B}_one` ? B : never) : never;

export const SETTINGS_STRING_TABLES = TABLE;
