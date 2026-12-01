import { defaultSettingsForCountry, nextPrayer, PRAYERS, prayerTimesFor, type PrayerSettings } from '../times';

const karachi = { latitude: 24.8607, longitude: 67.0011 };
const london = { latitude: 51.5074, longitude: -0.1278 };

const localTime = (d: Date, timeZone: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hour12: false }).format(d);

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

const karachiSettings: PrayerSettings = { method: 'Karachi', asr: 'hanafi', highLatitudeRule: 'recommended' };

describe('prayer times', () => {
  it('returns the five prayers in order', () => {
    const t = prayerTimesFor(karachi, '2026-12-01', karachiSettings);
    const order = [t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha].map((d) => d.getTime());
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('lands in plausible local windows for Karachi in December', () => {
    const t = prayerTimesFor(karachi, '2026-12-01', karachiSettings);
    const z = 'Asia/Karachi';
    expect(minutes(localTime(t.fajr, z))).toBeGreaterThan(minutes('05:20'));
    expect(minutes(localTime(t.fajr, z))).toBeLessThan(minutes('06:00'));
    expect(minutes(localTime(t.dhuhr, z))).toBeGreaterThan(minutes('12:10'));
    expect(minutes(localTime(t.dhuhr, z))).toBeLessThan(minutes('12:40'));
    expect(minutes(localTime(t.maghrib, z))).toBeGreaterThan(minutes('17:30'));
    expect(minutes(localTime(t.maghrib, z))).toBeLessThan(minutes('18:00'));
  });

  it('puts Hanafi Asr later than standard Asr', () => {
    const hanafi = prayerTimesFor(karachi, '2026-12-01', karachiSettings).asr;
    const standard = prayerTimesFor(karachi, '2026-12-01', { ...karachiSettings, asr: 'standard' }).asr;
    const diff = (hanafi.getTime() - standard.getTime()) / 60_000;
    expect(diff).toBeGreaterThan(30);
    expect(diff).toBeLessThan(90);
  });

  it('applies per-prayer minute adjustments', () => {
    const base = prayerTimesFor(karachi, '2026-12-01', karachiSettings);
    const adj = prayerTimesFor(karachi, '2026-12-01', { ...karachiSettings, adjustments: { isha: 10, fajr: -3 } });
    expect((adj.isha.getTime() - base.isha.getTime()) / 60_000).toBe(10);
    expect((adj.fajr.getTime() - base.fajr.getTime()) / 60_000).toBe(-3);
    expect(adj.dhuhr.getTime()).toBe(base.dhuhr.getTime());
  });

  it('handles high latitudes in summer', () => {
    const t = prayerTimesFor(london, '2027-06-21', { method: 'MoonsightingCommittee', asr: 'standard', highLatitudeRule: 'recommended' });
    for (const p of PRAYERS) expect(Number.isNaN(t[p].getTime())).toBe(false);
  });

  it('finds the next prayer and rolls over to tomorrow after Isha', () => {
    const t = prayerTimesFor(karachi, '2026-12-01', karachiSettings);
    const afterDhuhr = new Date(t.dhuhr.getTime() + 60_000);
    expect(nextPrayer(karachi, '2026-12-01', afterDhuhr, karachiSettings).name).toBe('asr');
    const lateNight = new Date(t.isha.getTime() + 60_000);
    const next = nextPrayer(karachi, '2026-12-01', lateNight, karachiSettings);
    expect(next.name).toBe('fajr');
    expect(next.time.getTime()).toBeGreaterThan(lateNight.getTime());
  });

  it('defaults the method by country', () => {
    expect(defaultSettingsForCountry('PK')).toMatchObject({ method: 'Karachi', asr: 'hanafi' });
    expect(defaultSettingsForCountry('ae')).toMatchObject({ method: 'Dubai', asr: 'standard' });
    expect(defaultSettingsForCountry(undefined).method).toBe('MuslimWorldLeague');
  });
});
