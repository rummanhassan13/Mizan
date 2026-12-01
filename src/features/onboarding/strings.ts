import type { AppLanguage } from '../../i18n/rtl';
import { fillTemplate, type StringVars } from '../habits/strings';

/**
 * Feature-local onboarding copy that the shared i18n resources don't have
 * yet. English and Urdu side by side. Plain UI copy only: never religious text.
 *
 * TODO(integration): fold these into src/i18n/resources under `onboarding.*`.
 */
const en = {
  urduRtlNote: 'Urdu reads right to left. Mizan needs a quick restart to turn the whole layout around.',
  restartedLater: 'The layout will switch the next time Mizan opens.',
  restartFailed: 'Please close Mizan and open it again to finish switching.',
  locationRationale: 'Mizan asks for your approximate location once, to work out prayer times. It’s rounded to about a kilometre, and Mizan never sends it anywhere.',
  locationBlocked: 'Location is blocked for Mizan. You can allow it in your phone’s settings, or search for your city.',
  locationUnavailable: 'We couldn’t find your location. Check that location is on, or search for your city.',
  openPhoneSettings: 'Open phone settings',
  skipLocationNote: 'Without a place, prayer times and prayer reminders wait until you set one in Settings.',
  setLaterAction: 'Set this later',
  changePlace: 'Change place',
  methodFor: 'Suggested for {{country}}',
  methodPick: 'Choose a calculation method',
  methodA11y: '{{name}}. {{detail}}',
  offsetValue: '{{value}} days',
  offsetNone: 'No adjustment',
  monthSection: 'Your month jar',
  ramadanNear: 'Ramadan is near. These are here if you want them.',
  chooseOne: 'Choose at least one habit to start your jar.',
  customLater: 'You can write your own habits later from the jar.',
  batteryTipsTitle: 'If reminders arrive late',
  samsungTitle: 'Samsung',
  samsungTip: 'Settings › Apps › Mizan › Battery › Unrestricted. Also check that Mizan isn’t in “Sleeping apps” under Battery › Background usage limits.',
  xiaomiTitle: 'Xiaomi, Redmi and POCO',
  xiaomiTip: 'Settings › Apps › Manage apps › Mizan › Battery saver › No restrictions, and turn on Autostart.',
  otherTitle: 'Other phones',
  otherTip: 'Look for Battery › Unrestricted or “Don’t optimise” for Mizan.',
  exactAlarmsTitle: 'Reminders on the minute',
  exactAlarmsBody: 'This phone may deliver reminders a few minutes late unless Mizan is allowed to set alarms and reminders.',
  exactAlarmsAction: 'Allow alarms and reminders',
  notificationsGranted: 'Reminders are on.',
  notificationsDenied: 'Reminders are off for now. You can turn them on later in Settings.',
  notificationsBlocked: 'Notifications are blocked for Mizan. You can allow them in your phone’s settings.',
  starting: 'Preparing your jar…',
  readyTitle: 'Your jar is ready',
  readyFirstDropped: 'Your first marble is in the jar.',
  readyNothingToTap: 'Your jar is waiting for its first marble.',
  goToJar: 'Go to my jar',
  readyLater: 'Later',
  stepA11y: 'Step {{current}} of {{total}}',
  finishError: 'Something went wrong while starting your jar. Your choices are still here; please try again.',
} as const;

type Key = keyof typeof en;

const ur: Record<Key, string> = {
  urduRtlNote: 'اردو دائیں سے بائیں پڑھی جاتی ہے۔ پوری ترتیب پلٹنے کے لیے میزان کو ایک بار دوبارہ شروع کرنا ہو گا۔',
  restartedLater: 'اگلی بار میزان کھلنے پر ترتیب بدل جائے گی۔',
  restartFailed: 'تبدیلی مکمل کرنے کے لیے میزان بند کر کے دوبارہ کھولیں۔',
  locationRationale: 'میزان اوقاتِ نماز نکالنے کے لیے صرف ایک بار آپ کا اندازاً مقام مانگتا ہے۔ یہ تقریباً ایک کلومیٹر تک گول کیا جاتا ہے، اور میزان اسے کہیں نہیں بھیجتا۔',
  locationBlocked: 'میزان کے لیے مقام کی اجازت بند ہے۔ آپ فون کی ترتیبات میں اجازت دے سکتے ہیں، یا اپنا شہر تلاش کریں۔',
  locationUnavailable: 'آپ کا مقام نہیں مل سکا۔ دیکھ لیں کہ لوکیشن آن ہے، یا اپنا شہر تلاش کریں۔',
  openPhoneSettings: 'فون کی ترتیبات کھولیں',
  skipLocationNote: 'مقام کے بغیر اوقاتِ نماز اور نماز کی یاد دہانیاں تب تک رکی رہیں گی جب تک آپ ترتیبات میں مقام نہ رکھیں۔',
  setLaterAction: 'بعد میں رکھیں',
  changePlace: 'مقام بدلیں',
  methodFor: '{{country}} کے لیے تجویز کردہ',
  methodPick: 'حساب کا طریقہ منتخب کریں',
  methodA11y: '{{name}}۔ {{detail}}',
  offsetValue: '{{value}} دن',
  offsetNone: 'کوئی تبدیلی نہیں',
  monthSection: 'آپ کا ماہانہ مرتبان',
  ramadanNear: 'رمضان قریب ہے۔ چاہیں تو یہ عادتیں موجود ہیں۔',
  chooseOne: 'مرتبان شروع کرنے کے لیے کم از کم ایک عادت منتخب کریں۔',
  customLater: 'اپنی عادتیں آپ بعد میں مرتبان سے خود لکھ سکتے ہیں۔',
  batteryTipsTitle: 'اگر یاد دہانیاں دیر سے آئیں',
  samsungTitle: 'سام سنگ',
  samsungTip: 'Settings › Apps › Mizan › Battery › Unrestricted۔ یہ بھی دیکھ لیں کہ میزان Battery › Background usage limits میں “Sleeping apps” میں نہ ہو۔',
  xiaomiTitle: 'شیاؤمی، ریڈمی اور پوکو',
  xiaomiTip: 'Settings › Apps › Manage apps › Mizan › Battery saver › No restrictions، اور Autostart آن کریں۔',
  otherTitle: 'دوسرے فون',
  otherTip: 'میزان کے لیے Battery › Unrestricted یا “Don’t optimise” تلاش کریں۔',
  exactAlarmsTitle: 'بروقت یاد دہانیاں',
  exactAlarmsBody: 'جب تک میزان کو الارم اور یاد دہانیاں رکھنے کی اجازت نہ ہو، یہ فون یاد دہانیاں چند منٹ دیر سے دے سکتا ہے۔',
  exactAlarmsAction: 'الارم اور یاد دہانیوں کی اجازت دیں',
  notificationsGranted: 'یاد دہانیاں آن ہیں۔',
  notificationsDenied: 'فی الحال یاد دہانیاں بند ہیں۔ آپ بعد میں ترتیبات سے انہیں آن کر سکتے ہیں۔',
  notificationsBlocked: 'میزان کے لیے اطلاعات بند ہیں۔ آپ فون کی ترتیبات میں اجازت دے سکتے ہیں۔',
  starting: 'آپ کا مرتبان تیار ہو رہا ہے…',
  readyTitle: 'آپ کا مرتبان تیار ہے',
  readyFirstDropped: 'آپ کی پہلی گولی مرتبان میں ہے۔',
  readyNothingToTap: 'آپ کا مرتبان اپنی پہلی گولی کا منتظر ہے۔',
  goToJar: 'میرے مرتبان پر جائیں',
  readyLater: 'بعد میں',
  stepA11y: 'مرحلہ {{current}} از {{total}}',
  finishError: 'مرتبان شروع کرتے ہوئے کچھ غلط ہو گیا۔ آپ کے انتخاب محفوظ ہیں، دوبارہ کوشش کریں۔',
};

const TABLE: Record<AppLanguage, Record<Key, string>> = { en, ur };

export type OnboardingStringKey = Key;

export function onboardingString(language: AppLanguage, key: Key, vars?: StringVars): string {
  return fillTemplate(TABLE[language][key] ?? en[key], vars);
}

export const ONBOARDING_STRING_TABLES = TABLE;
