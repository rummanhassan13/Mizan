import { PRAYERS, prayerTimesFor, type Location, type PrayerName, type PrayerSettings } from '../times';

/**
 * Sanity windows for five test cities through the year. Expected local times
 * follow published sunrise/sunset tables for each city and the method most
 * used there; each check allows ±10 minutes, so a wrong method, madhab,
 * time zone or coordinate shows up, while small library updates do not.
 */

type Slot = PrayerName | 'sunrise';
interface City {
  location: Location;
  timeZone: string;
  settings: PrayerSettings;
  /** Expected local HH:MM per date: fajr, sunrise, dhuhr, asr, maghrib, isha. */
  expected: Record<string, [string, string, string, string, string, string]>;
}

const CITIES: Record<string, City> = {
  Karachi: {
    location: { latitude: 24.86, longitude: 67.01 },
    timeZone: 'Asia/Karachi',
    settings: { method: 'Karachi', asr: 'hanafi', highLatitudeRule: 'recommended' },
    expected: {
      '2027-01-15': ['05:58', '07:19', '12:42', '16:28', '18:04', '19:24'],
      '2027-04-15': ['04:52', '06:10', '12:33', '17:05', '18:54', '20:13'],
      '2027-07-15': ['04:25', '05:52', '12:39', '17:20', '19:24', '20:51'],
      '2027-10-15': ['05:14', '06:30', '12:19', '16:28', '18:06', '19:21'],
    },
  },
  Lahore: {
    location: { latitude: 31.55, longitude: 74.34 },
    timeZone: 'Asia/Karachi',
    settings: { method: 'Karachi', asr: 'hanafi', highLatitudeRule: 'recommended' },
    expected: {
      '2027-01-15': ['05:37', '07:03', '12:13', '15:44', '17:21', '18:47'],
      '2027-04-15': ['04:10', '05:35', '12:04', '16:40', '18:31', '19:56'],
      '2027-07-15': ['03:31', '05:08', '12:10', '17:02', '19:09', '20:45'],
      '2027-10-15': ['04:44', '06:05', '11:50', '15:52', '17:31', '18:52'],
    },
  },
  London: {
    location: { latitude: 51.51, longitude: -0.13 },
    timeZone: 'Europe/London',
    settings: { method: 'MoonsightingCommittee', asr: 'standard', highLatitudeRule: 'recommended' },
    expected: {
      '2027-01-15': ['06:20', '08:00', '12:15', '14:02', '16:23', '17:53'],
      '2027-04-15': ['04:26', '06:06', '13:06', '16:49', '20:00', '21:08'],
      '2027-07-15': ['03:08', '05:01', '13:12', '17:24', '21:15', '22:25'],
      '2027-10-15': ['05:49', '07:24', '12:51', '15:32', '18:11', '19:30'],
    },
  },
  Toronto: {
    location: { latitude: 43.65, longitude: -79.38 },
    timeZone: 'America/Toronto',
    settings: { method: 'NorthAmerica', asr: 'standard', highLatitudeRule: 'recommended' },
    expected: {
      '2027-01-15': ['06:23', '07:48', '12:28', '14:48', '17:06', '18:31'],
      '2027-04-15': ['05:10', '06:35', '13:19', '17:04', '20:01', '21:26'],
      '2027-07-15': ['04:05', '05:50', '13:25', '17:27', '20:57', '22:41'],
      '2027-10-15': ['06:13', '07:32', '13:04', '16:03', '18:34', '19:53'],
    },
  },
  Dubai: {
    location: { latitude: 25.2, longitude: 55.27 },
    timeZone: 'Asia/Dubai',
    settings: { method: 'Dubai', asr: 'standard', highLatitudeRule: 'recommended' },
    expected: {
      '2027-01-15': ['05:45', '07:03', '12:31', '15:33', '17:53', '19:12'],
      '2027-04-15': ['04:37', '05:54', '12:22', '15:52', '18:44', '20:01'],
      '2027-07-15': ['04:09', '05:35', '12:28', '15:52', '19:15', '20:40'],
      '2027-10-15': ['05:00', '06:14', '12:08', '15:27', '17:55', '19:09'],
    },
  },
};

const SLOTS: Slot[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
const TOLERANCE_MIN = 10;

const localMinutes = (d: Date, timeZone: string) => {
  const s = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
  const [h, m] = s.split(':').map(Number);
  return (h % 24) * 60 + m;
};
const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

describe.each(Object.entries(CITIES))('%s', (_name, city) => {
  it.each(Object.entries(city.expected))('falls within sanity windows on %s', (date, expected) => {
    const t = prayerTimesFor(city.location, date, city.settings);
    SLOTS.forEach((slot, i) => {
      const actual = localMinutes(t[slot], city.timeZone);
      const diff = Math.abs(actual - toMinutes(expected[i]));
      if (diff > TOLERANCE_MIN) {
        throw new Error(`${slot} on ${date}: got ${actual} min, expected ${expected[i]} ±${TOLERANCE_MIN}`);
      }
    });
  });

  it('keeps the prayers in order every week of the year', () => {
    for (let week = 0; week < 52; week++) {
      const date = new Date(Date.UTC(2027, 0, 1 + week * 7)).toISOString().slice(0, 10);
      const t = prayerTimesFor(city.location, date, city.settings);
      const order = SLOTS.map((s) => t[s].getTime());
      expect(order.every((v) => Number.isFinite(v))).toBe(true);
      expect([...order].sort((a, b) => a - b)).toEqual(order);
      // Every prayer lands on the requested local calendar day in the city.
      for (const p of PRAYERS) {
        const day = new Intl.DateTimeFormat('en-CA', { timeZone: city.timeZone }).format(t[p]);
        expect(day).toBe(date);
      }
    }
  });
});
