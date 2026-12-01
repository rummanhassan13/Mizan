import type { AppLanguage } from '../../i18n/rtl';
import { fillTemplate, type TemplateVars } from '../common';

/**
 * Feature-local UI copy for the habit editor and the manage list, for text the
 * shared i18n resources don't have yet. English and Urdu side by side.
 * Plain UI copy only: never religious text.
 *
 * TODO(integration): fold these into src/i18n/resources under `habits.*`.
 */
const en = {
  manageTitle: 'Your habits',
  manageSubtitle: 'Reorder, edit or archive. Archived habits stay in past jars.',
  activeCount: '{{active}} of {{cap}} active',
  archivedSection: 'Archived',
  noArchived: 'Nothing archived.',
  moveUp: 'Move {{name}} up',
  moveDown: 'Move {{name}} down',
  editHabit: 'Edit {{name}}',
  restoreHabit: 'Restore {{name}}',
  archiveHabit: 'Archive {{name}}',
  newHabit: 'New habit',
  fromPresets: 'Add from presets',
  presetsTitle: 'Preset habits',
  presetsSubtitle: 'Tap one to open it in the editor, where you can adjust it before adding.',
  alreadyAdded: 'Already added',
  ramadanNear: 'Ramadan is near. These are here if you want them.',
  emptyTitle: 'No habits yet',
  emptyBody: 'Start with one or two. You can always add more.',
  nameTooLong: 'Keep the name under {{max}} characters.',
  targetMin: 'The target needs to be at least 1.',
  duplicateReminder: 'That reminder is already set.',
  kindLocked: 'This habit already has history, so it stays a habit to {{kind}}.',
  kindLockedBuild: 'build',
  kindLockedLeave: 'leave',
  badScheduleNote: 'Habits you’re leaving are watched every day.',
  reminderTime: 'Time',
  reminderPrayerLabel: 'Prayer',
  reminderOffsetLabel: 'Minutes from the prayer',
  reminderOffsetValue: '{{value}} min',
  reminderAtPrayerExactly: 'At the prayer time',
  remindersMax: 'Up to {{max}} reminders per habit.',
  reminderBadNote: 'The reminder won’t show this habit’s name on the lock screen.',
  softCapNote: 'You have {{count}} active habits. A smaller list is easier to keep up, but it’s your choice.',
  deleteHabit: 'Delete habit',
  deleteTitle: 'Delete this habit?',
  deleteBody: 'It has nothing logged yet, so no jar changes. This can’t be undone.',
  archiveInstead: 'It has history, so it can be archived but not deleted. Its marbles stay in your jars.',
  archivedOn: 'Archived {{date}}',
  notFoundTitle: 'This habit isn’t here any more',
  notFoundBody: 'It may have been deleted.',
  backToHabits: 'Back to habits',
  fixErrors: 'A couple of things need a look before saving.',
  categoryA11y: 'Category: {{name}}',
  unitHint: 'For example pages, glasses or minutes.',
  ramadanBadge: 'Ramadan',
  archiveShort: 'Archive',
  restoreShort: 'Restore',
  rulesFromToday: 'Changes to the schedule and target apply from today. Earlier days keep the rules they had.',
  reminderQuietNote: 'This time is inside your quiet hours, so this reminder won’t be sent. Change the time or your quiet hours.',
  seasonRamadan: 'In Ramadan',
} as const;

type Key = keyof typeof en;

const ur: Record<Key, string> = {
  manageTitle: 'آپ کی عادتیں',
  manageSubtitle: 'ترتیب بدلیں، ترمیم کریں یا محفوظ شدہ میں ڈالیں۔ محفوظ شدہ عادتیں پرانے مرتبانوں میں باقی رہتی ہیں۔',
  activeCount: '{{cap}} میں سے {{active}} فعال',
  archivedSection: 'محفوظ شدہ',
  noArchived: 'کچھ محفوظ شدہ نہیں۔',
  moveUp: '{{name}} کو اوپر کریں',
  moveDown: '{{name}} کو نیچے کریں',
  editHabit: '{{name}} میں ترمیم',
  restoreHabit: '{{name}} بحال کریں',
  archiveHabit: '{{name}} محفوظ شدہ میں ڈالیں',
  newHabit: 'نئی عادت',
  fromPresets: 'تجویز کردہ فہرست سے شامل کریں',
  presetsTitle: 'تجویز کردہ عادتیں',
  presetsSubtitle: 'کسی پر ٹیپ کریں، وہ ایڈیٹر میں کھلے گی جہاں شامل کرنے سے پہلے آپ اسے بدل سکتے ہیں۔',
  alreadyAdded: 'پہلے سے شامل',
  ramadanNear: 'رمضان قریب ہے۔ چاہیں تو یہ عادتیں موجود ہیں۔',
  emptyTitle: 'ابھی کوئی عادت نہیں',
  emptyBody: 'ایک دو سے آغاز کریں۔ آپ بعد میں مزید شامل کر سکتے ہیں۔',
  nameTooLong: 'نام {{max}} حروف سے کم رکھیں۔',
  targetMin: 'ہدف کم از کم 1 ہونا چاہیے۔',
  duplicateReminder: 'یہ یاد دہانی پہلے سے موجود ہے۔',
  kindLocked: 'اس عادت کی تاریخ موجود ہے، اس لیے یہ {{kind}} والی عادت ہی رہے گی۔',
  kindLockedBuild: 'اپنانے',
  kindLockedLeave: 'چھوڑنے',
  badScheduleNote: 'چھوڑنے والی عادتوں پر ہر روز نظر رکھی جاتی ہے۔',
  reminderTime: 'وقت',
  reminderPrayerLabel: 'نماز',
  reminderOffsetLabel: 'نماز سے کتنے منٹ',
  reminderOffsetValue: '{{value}} منٹ',
  reminderAtPrayerExactly: 'نماز کے وقت پر',
  remindersMax: 'ہر عادت کے لیے زیادہ سے زیادہ {{max}} یاد دہانیاں۔',
  reminderBadNote: 'یاد دہانی میں لاک اسکرین پر اس عادت کا نام نہیں آئے گا۔',
  softCapNote: 'آپ کی {{count}} عادتیں فعال ہیں۔ چھوٹی فہرست نبھانا آسان ہوتا ہے، مگر فیصلہ آپ کا ہے۔',
  deleteHabit: 'عادت حذف کریں',
  deleteTitle: 'یہ عادت حذف کریں؟',
  deleteBody: 'اس میں ابھی کچھ درج نہیں، اس لیے کوئی مرتبان نہیں بدلے گا۔ یہ واپس نہیں ہو سکتا۔',
  archiveInstead: 'اس کی تاریخ موجود ہے، اس لیے اسے حذف نہیں بلکہ محفوظ شدہ میں ڈالا جا سکتا ہے۔ اس کی گولیاں مرتبانوں میں رہیں گی۔',
  archivedOn: '{{date}} کو محفوظ شدہ میں ڈالی گئی',
  notFoundTitle: 'یہ عادت اب موجود نہیں',
  notFoundBody: 'شاید اسے حذف کر دیا گیا ہے۔',
  backToHabits: 'عادتوں پر واپس',
  fixErrors: 'محفوظ کرنے سے پہلے چند چیزیں دیکھ لیں۔',
  categoryA11y: 'زمرہ: {{name}}',
  unitHint: 'مثلاً صفحات، گلاس یا منٹ۔',
  ramadanBadge: 'رمضان',
  archiveShort: 'محفوظ کریں',
  restoreShort: 'بحال کریں',
  rulesFromToday: 'شیڈول اور ہدف میں تبدیلیاں آج سے لاگو ہوں گی۔ پچھلے دن اپنے پرانے اصولوں پر رہیں گے۔',
  reminderQuietNote: 'یہ وقت آپ کے خاموش اوقات میں ہے، اس لیے یہ یاد دہانی نہیں بھیجی جائے گی۔ وقت یا خاموش اوقات بدل لیں۔',
  seasonRamadan: 'رمضان میں',
};

const TABLE: Record<AppLanguage, Record<Key, string>> = { en, ur };

export type HabitStringKey = Key;
export type StringVars = TemplateVars;
export { fillTemplate };

/** Feature string in a given language (pure; used by tests and non-React code). */
export function habitString(language: AppLanguage, key: Key, vars?: StringVars): string {
  return fillTemplate(TABLE[language][key] ?? en[key], vars);
}

export const HABIT_STRING_TABLES = TABLE;
