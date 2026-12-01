import { hijriMonthName } from '../calendar/hijri';
import { prayerName } from '../prayer/methods';
import type { PrayerName } from '../prayer/times';
import type { NotificationLanguage } from './types';

/**
 * Notification text in English and Urdu. Short, warm and neutral. Rules:
 * no ayat, hadith or duas are quoted; no bad-habit names ever (bad habits
 * get a neutral check-in); fasting is always "optional" and "if you're able".
 */

export interface Text {
  title: string;
  body: string;
}

type L = NotificationLanguage;

export function adhanText(prayer: PrayerName, friday: boolean, lang: L): Text {
  const name = prayerName(prayer, lang, { friday });
  return lang === 'ur'
    ? { title: name, body: `${name} کا وقت ہو گیا ہے۔` }
    : { title: name, body: `It's time for ${name}.` };
}

/**
 * The adhan reminder on an excused day: only that the prayer's time has
 * begun, with no call to pray, since salah is paused.
 */
export function prayerTimeMarkerText(prayer: PrayerName, friday: boolean, lang: L): Text {
  const name = prayerName(prayer, lang, { friday });
  return lang === 'ur'
    ? { title: name, body: `${name} کا وقت شروع ہو گیا۔` }
    : { title: name, body: `${name} time has begun.` };
}

export function headsUpText(prayer: PrayerName, minutes: number, friday: boolean, lang: L): Text {
  const name = prayerName(prayer, lang, { friday });
  return lang === 'ur'
    ? { title: `${name} میں ${minutes} منٹ`, body: 'وضو اور تیاری کا وقت۔' }
    : { title: `${name} in ${minutes} minutes`, body: 'Time to get ready.' };
}

export function checkInText(prayer: PrayerName, friday: boolean, lang: L): Text {
  const name = prayerName(prayer, lang, { friday });
  return lang === 'ur'
    ? { title: `${name} پڑھ لی؟`, body: 'اگر پڑھ لی ہے تو ایک ٹیپ سے کنچا جار میں ڈالیں۔' }
    : { title: `Prayed ${name}?`, body: 'If you have, one tap adds its marble.' };
}

/** A good habit's reminder: its own name, and a gentle line. */
export function goodHabitText(
  name: string,
  anchor: { prayer: PrayerName; before: boolean } | null,
  lang: L,
): Text {
  if (!anchor) {
    return lang === 'ur'
      ? { title: name, body: 'آج کے جار کے لیے ایک چھوٹا سا قدم۔' }
      : { title: name, body: "A small step for today's jar." };
  }
  const p = prayerName(anchor.prayer, lang);
  if (lang === 'ur') {
    return { title: name, body: anchor.before ? `${p} سے پہلے: اس کا اچھا وقت ہے۔` : `${p} کے بعد: اس کا اچھا وقت ہے۔` };
  }
  return { title: name, body: `${anchor.before ? 'Before' : 'After'} ${p}: a good moment for it.` };
}

/** A bad habit's reminder. Deliberately nameless: it may show on the lock screen. */
export function neutralCheckInText(lang: L): Text {
  return lang === 'ur'
    ? { title: 'ایک نرم سی یاد دہانی', body: 'آج کا دن کیسا جا رہا ہے؟ ایک ٹیپ سے درج کریں۔' }
    : { title: 'A gentle check-in', body: 'How is today going? One tap to log it.' };
}

export function monThuFastText(targetWeekday: 1 | 4, lang: L): Text {
  if (lang === 'ur') {
    return { title: targetWeekday === 1 ? 'کل پیر ہے' : 'کل جمعرات ہے', body: 'اگر ہو سکے تو سنت روزہ۔' };
  }
  return {
    title: targetWeekday === 1 ? 'Tomorrow is Monday' : 'Tomorrow is Thursday',
    body: "An optional Sunnah fast, if you're able.",
  };
}

export function whiteDayFastText(day: number, month: number, lang: L): Text {
  const m = hijriMonthName(month, lang);
  return lang === 'ur'
    ? { title: `کل ${day} ${m} ہے`, body: 'ایامِ بیض میں سے ایک دن۔ اگر ہو سکے تو نفلی روزہ۔' }
    : { title: `Tomorrow is ${day} ${m}`, body: "One of the white days. An optional fast, if you're able." };
}

export function arafahFastText(lang: L): Text {
  return lang === 'ur'
    ? { title: 'کل یومِ عرفہ ہے', body: 'نفلی روزہ اور دعا کا دن۔' }
    : { title: 'Tomorrow is the Day of Arafah', body: 'An optional fast, and a day for dua.' };
}

export function ashuraFastText(day: 9 | 10, lang: L): Text {
  if (lang === 'ur') {
    return day === 9
      ? { title: 'کل 9 محرم ہے', body: 'عاشورہ کے ساتھ نفلی روزہ، اگر ہو سکے۔' }
      : { title: 'کل عاشورہ ہے', body: 'اگر ہو سکے تو نفلی روزہ۔' };
  }
  return day === 9
    ? { title: 'Tomorrow is 9 Muharram', body: "An optional fast alongside Ashura, if you're able." }
    : { title: 'Tomorrow is Ashura', body: "An optional fast, if you're able." };
}

export function fridayText(excused: boolean, lang: L): Text {
  if (lang === 'ur') {
    return {
      title: 'جمعہ مبارک',
      body: excused ? 'درود شریف اور دعا کا اچھا دن۔' : 'سورۂ کہف اور درود شریف کا اچھا دن۔',
    };
  }
  return {
    title: "Jumu'ah Mubarak",
    body: excused ? 'A good day for salawat and dua.' : 'A good day for Surah Al-Kahf and salawat.',
  };
}

export function fridayLastHourText(lang: L): Text {
  return lang === 'ur'
    ? { title: 'جمعہ کی آخری گھڑی', body: 'مغرب سے پہلے دعا کے لیے ایک پرسکون لمحہ۔' }
    : { title: 'The last hour of Friday', body: 'A quiet moment for dua before Maghrib.' };
}

export function lastTenNightsText(night: number, excused: boolean, lang: L): Text {
  const odd = night % 2 === 1;
  if (lang === 'ur') {
    const body = excused ? 'ذکر اور دعا کا وقت۔' : 'قیام اور دعا کا وقت۔';
    return { title: `رمضان کی ${night}ویں رات`, body: odd ? `طاق راتوں میں سے ایک۔ ${body}` : body };
  }
  const body = excused ? 'Time for dhikr and dua.' : 'Time for night prayer and dua.';
  return { title: `Night ${night} of Ramadan`, body: odd ? `One of the odd nights. ${body}` : body };
}

export function dhulHijjahText(day: number, lang: L): Text {
  if (day === 9) {
    return lang === 'ur'
      ? { title: 'یومِ عرفہ', body: 'دعا اور ذکر کا دن۔' }
      : { title: 'The Day of Arafah', body: 'A day for dua and dhikr.' };
  }
  if (day === 10) {
    return lang === 'ur'
      ? { title: 'عید الاضحیٰ مبارک', body: 'تکبیر اور ذکر کے دن۔' }
      : { title: 'Eid al-Adha Mubarak', body: 'Days of takbir and dhikr.' };
  }
  return lang === 'ur'
    ? { title: 'ذوالحجہ کے پہلے دس دن', body: `دن ${day}: ذکر اور نیک اعمال کا موسم۔` }
    : { title: 'The first ten days of Dhul Hijjah', body: `Day ${day}: a season for dhikr and good deeds.` };
}

export function shawwalText(daysLeft: number, first: boolean, lang: L): Text {
  if (lang === 'ur') {
    return {
      title: 'شوال کے چھ روزے',
      body: first
        ? 'جب آپ تیار ہوں، چھ روزے شروع کیے جا سکتے ہیں۔'
        : `چھ روزوں کے لیے شوال کے ${daysLeft} دن باقی ہیں۔`,
    };
  }
  return {
    title: 'Six fasts of Shawwal',
    body: first
      ? "Whenever you're ready, the six fasts can begin."
      : `${daysLeft} days of Shawwal left for the six fasts.`,
  };
}

export function ramadanCountdownText(days: number, lang: L): Text {
  if (lang === 'ur') {
    return {
      title: days === 1 ? 'رمضان متوقع طور پر کل سے' : `رمضان میں ${days} دن`,
      body: 'متوقع، چاند نظر آنے سے مشروط۔',
    };
  }
  return {
    title: days === 1 ? 'Ramadan is expected tomorrow' : `${days} days until Ramadan`,
    body: 'Expected, subject to moon sighting.',
  };
}

/** Android channel names and descriptions. */
export function channelText(channel: 'prayer' | 'reminders' | 'nudges', lang: L): { name: string; description: string } {
  const en = {
    prayer: { name: 'Prayer times', description: 'Adhan time and heads-up reminders' },
    reminders: { name: 'Reminders', description: 'Habit reminders and gentle prayer check-ins' },
    nudges: { name: 'Seasonal nudges', description: 'Sunnah days, Ramadan countdown and seasons' },
  };
  const ur = {
    prayer: { name: 'نماز کے اوقات', description: 'اذان کے وقت اور پیشگی یاد دہانیاں' },
    reminders: { name: 'یاد دہانیاں', description: 'عادات کی یاد دہانیاں اور نماز کی نرم پوچھ' },
    nudges: { name: 'موسمی یاد دہانیاں', description: 'سنت کے دن، رمضان کی الٹی گنتی اور خاص ایام' },
  };
  return (lang === 'ur' ? ur : en)[channel];
}
