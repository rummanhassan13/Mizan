import type { AppLanguage } from '../../i18n/rtl';

/**
 * Copy for the boot error screen, shown when the database cannot be opened.
 * At that point the saved language is unknown (it lives in the database), so
 * the screen shows every language, one after another. Plain UI copy only.
 */
export interface BootErrorCopy {
  language: AppLanguage;
  title: string;
  body: string;
}

export const BOOT_ERROR_COPY: readonly BootErrorCopy[] = [
  {
    language: 'en',
    title: 'Mizan could not open its data',
    body: 'Your data has not been changed. Please update the app to the latest version, then open it again.',
  },
  {
    language: 'ur',
    title: 'میزان اپنا ڈیٹا نہیں کھول سکا',
    body: 'آپ کا ڈیٹا تبدیل نہیں ہوا۔ براہ کرم ایپ کو تازہ ترین ورژن پر اپ ڈیٹ کریں، پھر اسے دوبارہ کھولیں۔',
  },
];
