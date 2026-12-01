import type { MotivationLanguage } from './types';

/**
 * Motivation line templates, English and Urdu.
 *
 * Tone rules (from the plan): hope over fear, never punishment, no hasanat
 * numbers, no claim that a deed was accepted, one line only. No ayat, hadith
 * or duas here: those come only from the reviewed content pack.
 *
 * Placeholders: {{fill}} fill phrase, {{day}} day of the month (ordinal in
 * English), {{count}} number, {{Count}} number word at sentence start,
 * {{span}} streak span, {{habit}} habit name, {{n}} plain number, {{month}} month name.
 */
export type Situation =
  // Jar line on open
  | 'jar.empty.start'
  | 'jar.empty.later'
  | 'jar.ahead'
  | 'jar.steady'
  | 'jar.growing'
  | 'jar.fewAhead'
  | 'jar.full'
  | 'jar.fullEnd'
  // Gold marble earned
  | 'streak.good'
  | 'streak.bad'
  // After resisted, slipped or tawbah
  | 'mercy.resisted.one'
  | 'mercy.resisted.run'
  | 'mercy.resisted.runClear'
  | 'mercy.slipped'
  | 'mercy.tawbah.clear'
  | 'mercy.tawbah.hazy'
  // Fill milestones
  | 'milestone.quarter'
  | 'milestone.half'
  | 'milestone.full'
  // Seasons
  | 'season.ramadanCountdown'
  | 'season.ramadanTomorrow'
  | 'season.ramadanDay'
  | 'season.lastTen'
  | 'season.eidFitr'
  | 'season.shawwal'
  | 'season.dhulHijjah'
  | 'season.arafah'
  | 'season.eidAdha'
  | 'season.ashuraEve'
  | 'season.ashura'
  | 'season.whiteDays'
  | 'season.friday';

export const COPY: Record<MotivationLanguage, Record<Situation, readonly string[]>> = {
  en: {
    'jar.empty.start': [
      'A fresh jar. One marble is a good start.',
      'New month, clear glass. The first marble is waiting.',
      'An empty jar and a whole month ahead.',
    ],
    'jar.empty.later': [
      'The jar is waiting. One marble today is enough to begin.',
      'It’s never late to start. One small deed today.',
    ],
    'jar.ahead': [
      '{{fill}} full and it’s only the {{day}}.',
      '{{fill}} full already, on the {{day}}.',
    ],
    'jar.steady': [
      '{{fill}} full. Small and steady.',
      '{{fill}} full, one marble at a time.',
    ],
    'jar.growing': [
      '{{count}} marbles so far. The glass keeps every one.',
      'Every marble counts. Today is a good day for one more.',
      '{{count}} marbles in the jar. Keep them coming, gently.',
    ],
    'jar.fewAhead': [
      '{{count}} marbles and it’s only the {{day}}.',
      'A good start: {{count}} marbles by the {{day}}.',
    ],
    'jar.full': [
      'The jar is full, and the month isn’t over yet.',
      'Full to the brim, with days still to go.',
    ],
    'jar.fullEnd': [
      'A full jar. What a month.',
      'Full to the brim. A month to be grateful for.',
    ],
    'streak.good': [
      '{{span}} of {{habit}}. Here’s your gold marble.',
      '{{span}} of {{habit}} without a gap. A gold marble for that.',
    ],
    'streak.bad': [
      '{{span}} free of {{habit}}. Here’s your gold marble.',
      '{{span}} holding firm against {{habit}}. A gold marble for that.',
    ],
    'mercy.resisted.one': [
      'Resisted. That one counts.',
      'You held firm. A crystal marble for it.',
      'Held back. Well done.',
    ],
    'mercy.resisted.run': [
      '{{Count}} resisted in a row. The glass is clearing.',
      '{{Count}} times in a row you held firm. The glass is clearing.',
    ],
    'mercy.resisted.runClear': [
      '{{Count}} resisted in a row. Clear glass.',
      '{{Count}} times in a row you held firm. Keep going.',
    ],
    'mercy.slipped': [
      'One slip doesn’t empty the jar.',
      'A slip, not the end. The door of tawbah is open.',
      'Be gentle with yourself. You can always turn back.',
    ],
    'mercy.tawbah.clear': [
      'Pearl now, and the glass is clear.',
      'The ember is pearl. Begin again, gently.',
    ],
    'mercy.tawbah.hazy': [
      'Pearl now. The glass is clearer than it was.',
      'The ember is pearl, and the haze is lifting.',
    ],
    'milestone.quarter': [
      'A quarter full.',
      'A quarter of the jar, one marble at a time.',
    ],
    'milestone.half': [
      'Half full.',
      'Halfway up the glass.',
    ],
    'milestone.full': [
      'The jar is full.',
      'Full to the brim.',
    ],
    'season.ramadanCountdown': [
      '{{n}} days until Ramadan (expected).',
      'Ramadan is {{n}} days away (expected). A good time to settle the routine.',
    ],
    'season.ramadanTomorrow': [
      'Ramadan is expected to begin tomorrow, subject to moon sighting.',
    ],
    'season.ramadanDay': [
      'Ramadan, day {{n}}. One marble at a time.',
      'Day {{n}} of Ramadan. Small and steady.',
    ],
    'season.lastTen': [
      'The last ten nights are here.',
      'The last ten nights. Make room for the night prayer.',
    ],
    'season.eidFitr': ['Eid mubarak.'],
    'season.shawwal': [
      'Shawwal: a good month for the six fasts.',
      'Six fasts of Shawwal, whenever suits you this month.',
    ],
    'season.dhulHijjah': [
      'The first ten days of Dhul Hijjah.',
      'The first ten days of Dhul Hijjah are here. A good time for dhikr.',
    ],
    'season.arafah': ['Today is the Day of Arafah.'],
    'season.eidAdha': ['Eid al-Adha mubarak.'],
    'season.ashuraEve': ['9 Muharram. Ashura is tomorrow.'],
    'season.ashura': ['Today is Ashura.'],
    'season.whiteDays': [
      'The white days: 13th to 15th of {{month}}.',
      'White days this week, the 13th to 15th of {{month}}.',
    ],
    'season.friday': [
      'It’s Jumu’ah.',
      'Jumu’ah today. A good day for Surah Al-Kahf.',
    ],
  },

  ur: {
    'jar.empty.start': [
      'نیا مرتبان۔ ایک گولی اچھا آغاز ہے۔',
      'نیا مہینہ، صاف شیشہ۔ پہلی گولی منتظر ہے۔',
      'خالی مرتبان، اور سامنے پورا مہینہ۔',
    ],
    'jar.empty.later': [
      'مرتبان منتظر ہے۔ آج ایک گولی آغاز کے لیے کافی ہے۔',
      'شروع کرنے میں کبھی دیر نہیں ہوتی۔ آج ایک چھوٹی سی نیکی۔',
    ],
    'jar.ahead': [
      'مرتبان {{fill}} بھر گیا، اور ابھی صرف {{day}} تاریخ ہے۔',
      '{{day}} تاریخ کو ہی مرتبان {{fill}} بھر چکا ہے۔',
    ],
    'jar.steady': [
      'مرتبان {{fill}} بھر گیا۔ تھوڑا تھوڑا، مسلسل۔',
      'مرتبان {{fill}} بھر گیا، ایک ایک گولی کر کے۔',
    ],
    'jar.growing': [
      'اب تک {{count}} گولیاں۔ شیشہ ہر ایک کو سنبھالے ہوئے ہے۔',
      'ہر گولی شمار ہوتی ہے۔ آج ایک اور کے لیے اچھا دن ہے۔',
      'مرتبان میں {{count}} گولیاں۔ نرمی سے جاری رکھیں۔',
    ],
    'jar.fewAhead': [
      '{{count}} گولیاں، اور ابھی صرف {{day}} تاریخ ہے۔',
      'اچھا آغاز: {{day}} تاریخ تک {{count}} گولیاں۔',
    ],
    'jar.full': [
      'مرتبان بھر گیا، اور مہینہ ابھی باقی ہے۔',
      'لبالب بھرا ہوا، اور ابھی دن باقی ہیں۔',
    ],
    'jar.fullEnd': [
      'بھرا ہوا مرتبان۔ کیا خوب مہینہ رہا۔',
      'لبالب بھرا ہوا۔ شکر کرنے والا مہینہ۔',
    ],
    'streak.good': [
      'مسلسل {{span}} {{habit}}۔ یہ رہی آپ کی سنہری گولی۔',
      'بغیر ناغہ {{span}} {{habit}}۔ اس پر ایک سنہری گولی۔',
    ],
    'streak.bad': [
      'مسلسل {{span}}، {{habit}} سے دور۔ یہ رہی آپ کی سنہری گولی۔',
      '{{span}} سے {{habit}} کے مقابلے میں ثابت قدم۔ اس پر ایک سنہری گولی۔',
    ],
    'mercy.resisted.one': [
      'آپ رُک گئے۔ یہ بھی شمار ہوتا ہے۔',
      'آپ ثابت قدم رہے۔ اس پر ایک بلوری گولی۔',
      'رُک گئے۔ بہت خوب۔',
    ],
    'mercy.resisted.run': [
      'مسلسل {{Count}} بار رُکے۔ شیشہ صاف ہو رہا ہے۔',
      'لگاتار {{Count}} بار ثابت قدم رہے۔ شیشہ صاف ہو رہا ہے۔',
    ],
    'mercy.resisted.runClear': [
      'مسلسل {{Count}} بار رُکے۔ شیشہ صاف ہے۔',
      'لگاتار {{Count}} بار ثابت قدم رہے۔ جاری رکھیں۔',
    ],
    'mercy.slipped': [
      'ایک لغزش سے مرتبان خالی نہیں ہوتا۔',
      'لغزش ہے، انجام نہیں۔ توبہ کا دروازہ کھلا ہے۔',
      'اپنے ساتھ نرمی کریں۔ لوٹ آنا ہمیشہ ممکن ہے۔',
    ],
    'mercy.tawbah.clear': [
      'اب موتی ہے، اور شیشہ صاف ہے۔',
      'انگارہ موتی بن گیا۔ نرمی سے پھر آغاز کریں۔',
    ],
    'mercy.tawbah.hazy': [
      'اب موتی ہے۔ شیشہ پہلے سے صاف ہے۔',
      'انگارہ موتی بن گیا، اور دھند چھٹ رہی ہے۔',
    ],
    'milestone.quarter': [
      'چوتھائی بھر گیا۔',
      'مرتبان کا چوتھائی، ایک ایک گولی کر کے۔',
    ],
    'milestone.half': [
      'آدھا بھر گیا۔',
      'شیشہ آدھا بھر گیا۔',
    ],
    'milestone.full': [
      'مرتبان بھر گیا۔',
      'لبالب بھر گیا۔',
    ],
    'season.ramadanCountdown': [
      'رمضان میں {{n}} دن باقی (متوقع)۔',
      'رمضان {{n}} دن دور ہے (متوقع)۔ معمول بنانے کا اچھا وقت۔',
    ],
    'season.ramadanTomorrow': [
      'رمضان کل سے متوقع ہے، چاند نظر آنے پر۔',
    ],
    'season.ramadanDay': [
      'رمضان کا {{n}} واں دن۔ ایک ایک گولی کر کے۔',
      'رمضان، {{n}} واں دن۔ تھوڑا تھوڑا، مسلسل۔',
    ],
    'season.lastTen': [
      'آخری دس راتیں آ گئیں۔',
      'آخری دس راتیں۔ قیام اللیل کے لیے وقت نکالیں۔',
    ],
    'season.eidFitr': ['عید مبارک۔'],
    'season.shawwal': [
      'شوال: چھ روزوں کے لیے اچھا مہینہ۔',
      'شوال کے چھ روزے، اس مہینے جب آپ کو سہولت ہو۔',
    ],
    'season.dhulHijjah': [
      'ذوالحجہ کے پہلے دس دن۔',
      'ذوالحجہ کے پہلے دس دن آ گئے۔ ذکر کے لیے اچھا وقت۔',
    ],
    'season.arafah': ['آج یومِ عرفہ ہے۔'],
    'season.eidAdha': ['عید الاضحیٰ مبارک۔'],
    'season.ashuraEve': ['9 محرم۔ کل عاشورہ ہے۔'],
    'season.ashura': ['آج عاشورہ ہے۔'],
    'season.whiteDays': [
      'ایامِ بیض: {{month}} کی 13 سے 15 تاریخ۔',
      'اس ہفتے ایامِ بیض ہیں، {{month}} کی 13 سے 15 تاریخ۔',
    ],
    'season.friday': [
      'آج جمعہ ہے۔',
      'آج جمعہ ہے۔ سورۃ الکہف کے لیے اچھا دن۔',
    ],
  },
};

/** Fill-level phrases, largest first. `min` is the fraction of the jar. */
export const FILL_PHRASES: readonly { min: number; en: string; ur: string }[] = [
  { min: 0.9, en: 'Nearly', ur: 'تقریباً پورا' },
  { min: 0.75, en: 'Three quarters', ur: 'تین چوتھائی' },
  { min: 2 / 3, en: 'Two thirds', ur: 'دو تہائی' },
  { min: 0.5, en: 'Half', ur: 'آدھا' },
  { min: 1 / 3, en: 'A third', ur: 'ایک تہائی' },
  { min: 0.25, en: 'A quarter', ur: 'چوتھائی' },
];
