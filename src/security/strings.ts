import type { AppLanguage } from '../i18n/rtl';

/**
 * Lock-screen copy the shared i18n resources don't have yet (the rest comes
 * from `settings.appLock.*`). Plain UI copy only.
 *
 * TODO(integration): fold these into src/i18n/resources under `settings.appLock.*`.
 */
const en = {
  attemptsLeft: 'That PIN isn’t right. {{count}} more tries before a short pause.',
  lastAttempt: 'That PIN isn’t right. One more try before a short pause.',
  waitFor: 'Too many tries. Please wait {{time}}, then try again.',
  deleteDigit: 'Delete last digit',
  digit: '{{digit}}',
  progress: '{{count}} of up to 6 digits entered',
  useBiometric: 'Use fingerprint or face',
  biometricFailed: 'That didn’t work. You can use your PIN instead.',
  forgot: 'Forgot PIN?',
  forgotTitle: 'Start again without the PIN?',
  forgotBody: 'Without the PIN, the only way in is to delete all data on this phone. If you exported a backup, you can restore it afterwards.',
  forgotConfirmTitle: 'Delete everything now?',
  forgotConfirmBody: 'All habits, jars and settings on this phone will be removed. This can’t be undone.',
  forgotAction: 'Delete and start again',
  deleteFailed: 'Something went wrong while deleting. Please try again.',
  coverLabel: 'Mizan is hidden while in the background',
  seconds: '{{count}} s',
  minutes: '{{count}} min',
} as const;

type Key = keyof typeof en;

const ur: Record<Key, string> = {
  attemptsLeft: 'یہ پن درست نہیں۔ مختصر وقفے سے پہلے {{count}} کوششیں باقی ہیں۔',
  lastAttempt: 'یہ پن درست نہیں۔ مختصر وقفے سے پہلے ایک کوشش باقی ہے۔',
  waitFor: 'بہت زیادہ کوششیں ہو گئیں۔ براہ کرم {{time}} انتظار کر کے دوبارہ کوشش کریں۔',
  deleteDigit: 'آخری ہندسہ مٹائیں',
  digit: '{{digit}}',
  progress: 'زیادہ سے زیادہ 6 میں سے {{count}} ہندسے درج ہوئے',
  useBiometric: 'فنگر پرنٹ یا چہرے سے کھولیں',
  biometricFailed: 'یہ کام نہیں ہوا۔ آپ پن استعمال کر سکتے ہیں۔',
  forgot: 'پن بھول گئے؟',
  forgotTitle: 'پن کے بغیر نئے سرے سے شروع کریں؟',
  forgotBody: 'پن کے بغیر اندر جانے کا واحد راستہ اس فون کا سارا ڈیٹا مٹانا ہے۔ اگر آپ نے بیک اپ بنایا تھا تو بعد میں اسے بحال کر سکتے ہیں۔',
  forgotConfirmTitle: 'ابھی سب کچھ مٹا دیں؟',
  forgotConfirmBody: 'اس فون سے تمام عادتیں، مرتبان اور ترتیبات ہٹا دی جائیں گی۔ یہ واپس نہیں ہو سکتا۔',
  forgotAction: 'مٹائیں اور نئے سرے سے شروع کریں',
  deleteFailed: 'مٹاتے ہوئے کچھ غلط ہو گیا۔ براہ کرم دوبارہ کوشش کریں۔',
  coverLabel: 'پس منظر میں میزان چھپا ہوا ہے',
  seconds: '{{count}} سیکنڈ',
  minutes: '{{count}} منٹ',
};

const TABLE: Record<AppLanguage, Record<Key, string>> = { en, ur };

export type LockStringKey = Key;

/** Fills `{{name}}` placeholders. */
function fill(template: string, vars: Record<string, string | number> = {}): string {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

export function lockString(language: AppLanguage, key: Key, vars?: Record<string, string | number>): string {
  return fill(TABLE[language][key] ?? en[key], vars);
}

/** "45 s" or "5 min" (rounded up), for the wrong-PIN wait. */
export function formatWait(ms: number, language: AppLanguage): string {
  const seconds = Math.max(1, Math.ceil(ms / 1000));
  if (seconds < 60) return lockString(language, 'seconds', { count: seconds });
  return lockString(language, 'minutes', { count: Math.ceil(seconds / 60) });
}

/** The message after a failed PIN, or null when there's nothing to say. */
export function pinFailureMessage(
  language: AppLanguage,
  result: { reason: 'wrong' | 'locked_out' | 'not_set'; retryInMs: number; attemptsLeft: number },
): string | null {
  if (result.reason === 'locked_out') return lockString(language, 'waitFor', { time: formatWait(result.retryInMs, language) });
  if (result.reason === 'wrong') {
    return result.attemptsLeft <= 1 ? lockString(language, 'lastAttempt') : lockString(language, 'attemptsLeft', { count: result.attemptsLeft });
  }
  return null;
}

export const LOCK_STRING_TABLES = TABLE;
