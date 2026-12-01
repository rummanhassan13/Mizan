import { fromHijri, toHijri } from '../../calendar/hijri';
import { addDays } from '../../engine/dates';
import { prayerTimesFor } from '../../prayer/times';
import {
  CHECK_IN_LEAD_MIN,
  MAX_NON_PRAYER_PER_DAY,
  MAX_PENDING,
  plannerInputFrom,
  planNotifications,
} from '../planner';
import type { PlannedNotification } from '../types';
import {
  habit,
  hhmm,
  input,
  localDay,
  log,
  london,
  noSunnah,
  ofKind,
  prayerSettings,
  prefs,
  salah,
  WED_5AM,
} from './helpers';

const keys = (plan: PlannedNotification[]) => plan.map((n) => n.key);
const at = (y: number, m: number, d: number, h = 7, min = 0) => new Date(y, m - 1, d, h, min);

describe('adhan reminders', () => {
  it('plans five a day for the 7-day window, on the prayer channel', () => {
    const plan = planNotifications(input());
    const adhan = ofKind(plan, 'prayer');
    expect(adhan).toHaveLength(35);
    expect(new Set(keys(adhan)).size).toBe(35);
    expect(adhan.every((n) => n.channel === 'prayer')).toBe(true);
    expect(adhan[0]).toMatchObject({ key: 'prayer:2026-12-02:fajr', title: 'Fajr', body: "It's time for Fajr.", ref: 'fajr' });
    const t = prayerTimesFor(london, '2026-12-02', prayerSettings);
    expect(adhan[0].fireAt).toBe(t.fajr.toISOString());
  });

  it("calls Friday's Dhuhr Jumu'ah", () => {
    const plan = planNotifications(input());
    expect(plan.find((n) => n.key === 'prayer:2026-12-04:dhuhr')?.title).toBe("Jumu'ah");
    expect(plan.find((n) => n.key === 'prayer:2026-12-03:dhuhr')?.title).toBe('Dhuhr');
  });

  it('plans nothing at or before now, and nothing past the window', () => {
    const now = at(2026, 12, 2, 13, 0);
    const plan = planNotifications(input({ now }));
    expect(plan.every((n) => Date.parse(n.fireAt) > now.getTime())).toBe(true);
    expect(plan.every((n) => localDay(n.fireAt) <= '2026-12-08')).toBe(true);
    expect(keys(plan)).not.toContain('prayer:2026-12-02:fajr');
    expect(keys(plan)).toContain('prayer:2026-12-08:isha');
    expect(keys(plan)).not.toContain('prayer:2026-12-09:fajr');
  });

  it('can be turned off', () => {
    const plan = planNotifications(input({ prefs: prefs({ prayerReminders: false }) }));
    expect(ofKind(plan, 'prayer')).toHaveLength(0);
  });

  it('adds heads-ups before each adhan, kept even in quiet hours', () => {
    const plan = planNotifications(input({ prefs: prefs({ prayerHeadsUpMin: 10, quietHours: { enabled: true, start: '05:00', end: '07:30' } }) }));
    const heads = ofKind(plan, 'headsUp');
    const fajr = plan.find((n) => n.key === 'prayer:2026-12-02:fajr')!;
    const fajrHeads = heads.find((n) => n.key === 'headsUp:2026-12-02:fajr')!;
    expect(Date.parse(fajr.fireAt) - Date.parse(fajrHeads.fireAt)).toBe(10 * 60_000);
    expect(fajrHeads.title).toBe('Fajr in 10 minutes');
    expect(fajr.fireAt).toBeDefined();
  });
});

describe('total cap', () => {
  it('keeps at most 60, every adhan first, then the rest by time', () => {
    const habits = [salah, ...Array.from({ length: 4 }, (_, i) => habit({ id: `h${i}`, reminders: [{ kind: 'clock', time: `1${i}:00` }] }))];
    const plan = planNotifications(input({ habits, prefs: prefs({ prayerHeadsUpMin: 15 }) }));
    expect(plan).toHaveLength(MAX_PENDING);
    expect(ofKind(plan, 'prayer')).toHaveLength(35);
    // 25 slots left: the earliest heads-ups, check-ins and habit reminders win.
    const others = plan.filter((n) => n.kind !== 'prayer');
    const latestKept = Math.max(...others.map((n) => Date.parse(n.fireAt)));
    const all = planNotifications(input({ habits, prefs: prefs({ prayerHeadsUpMin: 15 }), maxPending: 1000 }));
    const dropped = all.filter((n) => n.kind !== 'prayer' && !keys(plan).includes(n.key));
    expect(dropped.length).toBeGreaterThan(0);
    expect(dropped.every((n) => Date.parse(n.fireAt) >= latestKept)).toBe(true);
    // Output is in time order.
    const times = plan.map((n) => Date.parse(n.fireAt));
    expect([...times].sort((a, b) => a - b)).toEqual(times);
  });

  it('honours a smaller cap', () => {
    expect(planNotifications(input({ maxPending: 10 }))).toHaveLength(10);
  });
});

describe('prayer check-ins', () => {
  const t = prayerTimesFor(london, '2026-12-02', prayerSettings);

  it('checks in before the next prayer for each unlogged prayer, today only', () => {
    const now = at(2026, 12, 2, 12, 30);
    const logs = [log('salah', '2026-12-02'), log('salah', '2026-12-02')];
    const plan = planNotifications(input({ now, todayLogs: logs, prefs: prefs({ quietHours: { enabled: false, start: '22:30', end: '06:00' } }) }));
    const checks = ofKind(plan, 'checkIn');
    expect(keys(checks)).toEqual(['checkIn:2026-12-02:asr', 'checkIn:2026-12-02:maghrib', 'checkIn:2026-12-02:isha']);
    expect(checks[0]).toMatchObject({ title: 'Prayed Asr?', channel: 'reminders', ref: 'asr' });
    expect(Date.parse(checks[0].fireAt)).toBe(t.maghrib.getTime() - CHECK_IN_LEAD_MIN * 60_000);
    // Isha's check-in comes before tomorrow's Fajr.
    const fajrTomorrow = prayerTimesFor(london, '2026-12-03', prayerSettings).fajr;
    expect(Date.parse(checks[2].fireAt)).toBe(fajrTomorrow.getTime() - CHECK_IN_LEAD_MIN * 60_000);
  });

  it("moves Isha's pre-dawn check-in to just before quiet hours, while Isha's time is open", () => {
    const plan = planNotifications(input({ now: at(2026, 12, 2, 12, 30) }));
    const isha = plan.find((n) => n.key === 'checkIn:2026-12-02:isha');
    expect(isha).toBeDefined();
    expect(hhmm(isha!.fireAt)).toBe('22:15');
    expect(Date.parse(isha!.fireAt)).toBeGreaterThan(t.isha.getTime());
  });

  it("drops Isha's check-in when quiet hours leave no time after Isha", () => {
    const quiet = { enabled: true, start: '17:00', end: '07:00' }; // London Isha is about 17:30
    const plan = planNotifications(input({ now: at(2026, 12, 2, 12, 30), prefs: prefs({ quietHours: quiet }) }));
    expect(keys(ofKind(plan, 'checkIn'))).not.toContain('checkIn:2026-12-02:isha');
  });

  it('disappears once the prayer is logged', () => {
    const now = at(2026, 12, 2, 12, 30);
    const before = planNotifications(input({ now, todayLogs: [log('salah', '2026-12-02'), log('salah', '2026-12-02')] }));
    expect(keys(before)).toContain('checkIn:2026-12-02:asr');
    const logs3 = [log('salah', '2026-12-02', { count: 3 })];
    const after = planNotifications(input({ now, todayLogs: logs3 }));
    expect(keys(after)).not.toContain('checkIn:2026-12-02:asr');
    expect(keys(after)).toContain('checkIn:2026-12-02:maghrib');
  });

  it('follows per-prayer logs: a prayer logged out of order has no check-in, the open ones keep theirs', () => {
    const now = at(2026, 12, 2, 12, 30);
    const quietOff = prefs({ quietHours: { enabled: false, start: '22:30', end: '06:00' } });
    // Asr logged ahead of Dhuhr (and Fajr): Asr's check-in goes, Dhuhr's stays.
    const asrOnly = [log('salah', '2026-12-02', { prayer: 'asr' })];
    const plan = keys(ofKind(planNotifications(input({ now, todayLogs: asrOnly, prefs: quietOff })), 'checkIn'));
    expect(plan).not.toContain('checkIn:2026-12-02:asr');
    expect(plan).toEqual(expect.arrayContaining(['checkIn:2026-12-02:dhuhr', 'checkIn:2026-12-02:maghrib', 'checkIn:2026-12-02:isha']));
    // Counting units in order would have treated that log as Fajr and still asked about Asr.
    const mixed = [log('salah', '2026-12-02'), log('salah', '2026-12-02', { prayer: 'maghrib' })];
    const plan2 = keys(ofKind(planNotifications(input({ now, todayLogs: mixed, prefs: quietOff })), 'checkIn'));
    expect(plan2).toEqual(['checkIn:2026-12-02:dhuhr', 'checkIn:2026-12-02:asr', 'checkIn:2026-12-02:isha']);
    // An undone tagged log brings the check-in back.
    const undone = [log('salah', '2026-12-02', { prayer: 'asr', undoneAt: '2026-12-02T12:00:00.000Z' })];
    expect(keys(planNotifications(input({ now, todayLogs: undone, prefs: quietOff })))).toContain('checkIn:2026-12-02:asr');
  });

  it('ignores undone logs and logs from other days', () => {
    const now = at(2026, 12, 2, 12, 30);
    const logs = [
      log('salah', '2026-12-02', { count: 5, undoneAt: '2026-12-02T10:00:00.000Z' }),
      log('salah', '2026-12-01', { count: 5 }),
    ];
    expect(keys(planNotifications(input({ now, todayLogs: logs })))).toContain('checkIn:2026-12-02:asr');
  });

  it('needs the salah habit, the setting and a location', () => {
    const now = at(2026, 12, 2, 12, 30);
    expect(ofKind(planNotifications(input({ now, habits: [] })), 'checkIn')).toHaveLength(0);
    expect(ofKind(planNotifications(input({ now, prefs: prefs({ checkIns: false }) })), 'checkIn')).toHaveLength(0);
    expect(ofKind(planNotifications(input({ now, location: null })), 'checkIn')).toHaveLength(0);
    const custom = habit({ id: 'my-salah', targetCount: 5, marblePerUnit: true });
    expect(ofKind(planNotifications(input({ now, habits: [custom], salahHabitId: 'my-salah' })), 'checkIn').length).toBeGreaterThan(0);
  });

  it('never plans check-ins for tomorrow', () => {
    const plan = planNotifications(input({ now: at(2026, 12, 2, 20, 0) }));
    expect(ofKind(plan, 'checkIn').every((n) => n.key.includes('2026-12-02'))).toBe(true);
  });
});

describe('habit reminders', () => {
  const quran = habit({ id: 'quran', name: 'Quran', targetCount: 2, reminders: [{ kind: 'clock', time: '09:00' }] });

  it('fires at a clock time on each scheduled day, with the habit name', () => {
    const plan = ofKind(planNotifications(input({ habits: [salah, quran] })), 'habit');
    expect(plan).toHaveLength(7);
    expect(plan[0]).toMatchObject({ key: 'habit:quran:2026-12-02:0', title: 'Quran', body: "A small step for today's jar.", ref: 'quran', channel: 'reminders' });
    expect(plan.map((n) => hhmm(n.fireAt))).toEqual(Array(7).fill('09:00'));
  });

  it('anchors to a prayer with an offset', () => {
    const afterIsha = habit({ id: 'adhkar', name: 'Evening adhkar', reminders: [{ kind: 'prayer', prayer: 'isha', offsetMin: 15 }] });
    const beforeFajr = habit({ id: 'tahajjud', name: 'Tahajjud', reminders: [{ kind: 'prayer', prayer: 'fajr', offsetMin: -60 }] });
    const plan = planNotifications(input({ habits: [afterIsha, beforeFajr], prefs: prefs({ quietHours: { enabled: false, start: '22:30', end: '06:00' } }) }));
    const isha = prayerTimesFor(london, '2026-12-03', prayerSettings).isha;
    const n = plan.find((x) => x.key === 'habit:adhkar:2026-12-03:0')!;
    expect(Date.parse(n.fireAt)).toBe(isha.getTime() + 15 * 60_000);
    expect(n.body).toBe('After Isha: a good moment for it.');
    expect(plan.find((x) => x.key === 'habit:tahajjud:2026-12-03:0')?.body).toBe('Before Fajr: a good moment for it.');
  });

  it('skips today once the target is met, but not when partly done', () => {
    const now = at(2026, 12, 2, 7, 0);
    const done = planNotifications(input({ now, habits: [quran], todayLogs: [log('quran', '2026-12-02', { count: 2 })] }));
    expect(keys(done)).not.toContain('habit:quran:2026-12-02:0');
    expect(keys(done)).toContain('habit:quran:2026-12-03:0');
    const partly = planNotifications(input({ now, habits: [quran], todayLogs: [log('quran', '2026-12-02', { count: 1 })] }));
    expect(keys(partly)).toContain('habit:quran:2026-12-02:0');
    const intended = planNotifications(input({ now, habits: [quran], todayLogs: [log('quran', '2026-12-02', { type: 'intended' })] }));
    expect(keys(intended)).not.toContain('habit:quran:2026-12-02:0');
  });

  it('follows the schedule and the habit lifetime', () => {
    const fridays = habit({ id: 'halaqah', schedule: { type: 'weekdays', days: [5] }, reminders: [{ kind: 'clock', time: '18:00' }] });
    expect(keys(ofKind(planNotifications(input({ habits: [fridays] })), 'habit'))).toEqual(['habit:halaqah:2026-12-04:0']);
    const archived = habit({ id: 'old', archivedOn: '2026-12-04', reminders: [{ kind: 'clock', time: '18:00' }] });
    expect(keys(ofKind(planNotifications(input({ habits: [archived] })), 'habit'))).toEqual([
      'habit:old:2026-12-02:0',
      'habit:old:2026-12-03:0',
    ]);
    const monThu = habit({ id: 'fast', schedule: { type: 'sunnah', rule: 'mon_thu' }, reminders: [{ kind: 'clock', time: '18:00' }] });
    expect(keys(ofKind(planNotifications(input({ habits: [monThu] })), 'habit'))).toEqual([
      'habit:fast:2026-12-03:0',
      'habit:fast:2026-12-07:0',
    ]);
  });

  it('keeps prayer-anchored reminders inside quiet hours (after Fajr), drops clock ones', () => {
    const afterFajr = habit({ id: 'adhkar', name: 'Morning adhkar', reminders: [{ kind: 'prayer', prayer: 'fajr', offsetMin: 10 }] });
    // London Fajr is around 06:00 in December: quiet hours until 07:30 cover it.
    const quiet = { enabled: true, start: '22:30', end: '07:30' };
    const plan = ofKind(planNotifications(input({ habits: [afterFajr], prefs: prefs({ quietHours: quiet }) })), 'habit');
    expect(plan).toHaveLength(7);
    const fajr = prayerTimesFor(london, '2026-12-03', prayerSettings).fajr;
    expect(Date.parse(plan.find((n) => n.key === 'habit:adhkar:2026-12-03:0')!.fireAt)).toBe(fajr.getTime() + 10 * 60_000);
  });

  it('names preset habits in the app language, custom names as typed', () => {
    const adhkar = habit({ id: 'adhkar', name: 'Morning adhkar', presetKey: 'adhkar_morning', reminders: [{ kind: 'clock', time: '09:00' }] });
    const renamed = habit({ id: 'mine', name: 'My own wird', presetKey: 'adhkar_evening', reminders: [{ kind: 'clock', time: '10:00' }] });
    const ur = ofKind(planNotifications(input({ language: 'ur', habits: [adhkar, renamed] })), 'habit');
    const urTitle = ur.find((n) => n.key === 'habit:adhkar:2026-12-02:0')!.title;
    expect(urTitle).not.toBe('Morning adhkar');
    expect(urTitle).not.toMatch(/[A-Za-z]/);
    expect(ur.find((n) => n.key === 'habit:mine:2026-12-02:0')!.title).toBe('My own wird');
    const en = ofKind(planNotifications(input({ habits: [adhkar] })), 'habit');
    expect(en[0].title).toBe('Morning adhkar');
  });

  it('skips a Ramadan habit outside Ramadan', () => {
    const fast = habit({ id: 'fast', season: 'ramadan', reminders: [{ kind: 'clock', time: '09:00' }] });
    expect(ofKind(planNotifications(input({ habits: [fast] })), 'habit')).toHaveLength(0);
    const ramadan = fromHijri({ year: 1448, month: 9, day: 10 });
    const inside = ofKind(planNotifications(input({ habits: [fast], now: new Date(`${ramadan}T05:00:00`) })), 'habit');
    expect(inside).toHaveLength(7);
  });

  it('drops reminders inside quiet hours and malformed times', () => {
    const late = habit({ id: 'late', reminders: [{ kind: 'clock', time: '23:00' }, { kind: 'clock', time: '06:30' }, { kind: 'clock', time: '25:00' }] });
    const plan = ofKind(planNotifications(input({ habits: [late] })), 'habit');
    expect(plan.map((n) => hhmm(n.fireAt))).toEqual(Array(7).fill('06:30'));
    const off = ofKind(planNotifications(input({ habits: [late], prefs: prefs({ quietHours: { enabled: false, start: '22:30', end: '06:00' } }) })), 'habit');
    expect(off).toHaveLength(14);
  });

  it('skips prayer-anchored reminders without a location, keeps clock ones', () => {
    const anchored = habit({ id: 'a', reminders: [{ kind: 'prayer', prayer: 'asr', offsetMin: 0 }, { kind: 'clock', time: '12:00' }] });
    const plan = planNotifications(input({ habits: [anchored], location: null }));
    expect(plan.every((n) => n.kind === 'habit' && hhmm(n.fireAt) === '12:00')).toBe(true);
    expect(plan).toHaveLength(7);
  });

  it('can be turned off', () => {
    expect(ofKind(planNotifications(input({ habits: [quran], prefs: prefs({ habitReminders: false }) })), 'habit')).toHaveLength(0);
  });

  it('caps non-prayer reminders at 6 a day, earliest first', () => {
    const many = Array.from({ length: 9 }, (_, i) => habit({ id: `h${i}`, reminders: [{ kind: 'clock', time: `${String(9 + i).padStart(2, '0')}:00` }] }));
    const plan = ofKind(planNotifications(input({ habits: many, prefs: prefs({ prayerReminders: false }) })), 'habit');
    const perDay = new Map<string, string[]>();
    for (const n of plan) perDay.set(localDay(n.fireAt), [...(perDay.get(localDay(n.fireAt)) ?? []), hhmm(n.fireAt)]);
    for (const times of perDay.values()) {
      expect(times).toEqual(['09:00', '10:00', '11:00', '12:00', '13:00', '14:00']);
    }
    expect(MAX_NON_PRAYER_PER_DAY).toBe(6);
  });
});

describe('privacy', () => {
  const smoking = habit({ id: 'h-7f3a', name: 'Smoking', kind: 'bad', categoryKey: 'body', reminders: [{ kind: 'clock', time: '20:00' }] });
  const backbiting = habit({ id: 'bb', name: 'Backbiting', kind: 'bad', categoryKey: 'huquq_ibad', reminders: [{ kind: 'prayer', prayer: 'isha', offsetMin: 30 }] });

  it.each(['en', 'ur'] as const)('never puts a bad habit name in any notification (%s)', (language) => {
    const plan = planNotifications(input({ language, habits: [salah, smoking, backbiting] }));
    const habitNotes = ofKind(plan, 'habit');
    expect(habitNotes.length).toBe(14);
    const everything = JSON.stringify(plan);
    expect(everything).not.toMatch(/smoking|backbiting/i);
    expect(habitNotes.every((n) => n.title === (language === 'en' ? 'A gentle check-in' : 'ایک نرم سی یاد دہانی'))).toBe(true);
  });

  it("skips a bad habit's check-in once anything is logged for it today", () => {
    const now = at(2026, 12, 2, 7, 0);
    const resisted = planNotifications(input({ now, habits: [smoking], todayLogs: [log('h-7f3a', '2026-12-02', { type: 'resisted' })] }));
    expect(keys(resisted)).not.toContain('habit:h-7f3a:2026-12-02:0');
    const slipped = planNotifications(input({ now, habits: [smoking], todayLogs: [log('h-7f3a', '2026-12-02', { type: 'slipped' })] }));
    expect(keys(slipped)).not.toContain('habit:h-7f3a:2026-12-02:0');
    expect(keys(slipped)).toContain('habit:h-7f3a:2026-12-03:0');
  });
});

describe('excused periods', () => {
  const tahajjud = habit({ id: 'tahajjud', excuseGroup: 'salah_fasting', reminders: [{ kind: 'clock', time: '09:00' }] });
  const water = habit({ id: 'water', categoryKey: 'body', reminders: [{ kind: 'clock', time: '10:00' }] });

  it('pauses salah/fasting habits under that scope; other habits continue', () => {
    const excused = [{ id: 'e', start: '2026-12-03', end: '2026-12-04', scope: 'salah_fasting' as const }];
    const plan = planNotifications(input({ habits: [tahajjud, water], excused }));
    const t = keys(plan).filter((k) => k.startsWith('habit:tahajjud'));
    expect(t).not.toContain('habit:tahajjud:2026-12-03:0');
    expect(t).not.toContain('habit:tahajjud:2026-12-04:0');
    expect(t).toContain('habit:tahajjud:2026-12-05:0');
    expect(keys(plan).filter((k) => k.startsWith('habit:water'))).toHaveLength(7);
  });

  it('pauses every habit under the "all" scope, including open-ended periods', () => {
    const excused = [{ id: 'e', start: '2026-12-05', end: null, scope: 'all' as const }];
    const plan = ofKind(planNotifications(input({ habits: [tahajjud, water], excused })), 'habit');
    expect(plan.every((n) => localDay(n.fireAt) < '2026-12-05')).toBe(true);
    expect(plan).toHaveLength(6);
  });

  it('pauses heads-ups and check-ins, keeps adhan times', () => {
    const now = at(2026, 12, 2, 12, 30);
    const excused = [{ id: 'e', start: '2026-12-01', end: '2026-12-03', scope: 'salah_fasting' as const }];
    const plan = planNotifications(input({ now, excused, prefs: prefs({ prayerHeadsUpMin: 10 }) }));
    expect(ofKind(plan, 'checkIn')).toHaveLength(0);
    expect(keys(ofKind(plan, 'headsUp')).some((k) => k.includes('2026-12-03'))).toBe(false);
    expect(keys(ofKind(plan, 'headsUp')).some((k) => k.includes('2026-12-04'))).toBe(true);
    expect(keys(plan)).toContain('prayer:2026-12-03:asr');
  });

  it('turns the adhan into a neutral time marker on excused days, never "time for"', () => {
    const excused = [{ id: 'e', start: '2026-12-03', end: '2026-12-03', scope: 'all' as const }];
    const plan = planNotifications(input({ excused }));
    expect(plan.find((n) => n.key === 'prayer:2026-12-03:asr')).toMatchObject({ title: 'Asr', body: 'Asr time has begun.' });
    expect(ofKind(plan, 'prayer').filter((n) => n.key.includes('2026-12-03')).every((n) => !/time for/i.test(n.body))).toBe(true);
    expect(plan.find((n) => n.key === 'prayer:2026-12-04:asr')?.body).toBe("It's time for Asr.");
    const ur = planNotifications(input({ excused, language: 'ur' }));
    expect(ur.find((n) => n.key === 'prayer:2026-12-03:asr')?.body).not.toBe('عصر کا وقت ہو گیا ہے۔');
  });
});

describe('Sunnah nudges', () => {
  const sunnah = (over: Partial<typeof noSunnah>) => prefs({ sunnah: { ...noSunnah, ...over } });

  it('are off by default', () => {
    expect(ofKind(planNotifications(input()), 'sunnah')).toHaveLength(0);
  });

  it('remind of Monday and Thursday fasts the evening before', () => {
    const plan = ofKind(planNotifications(input({ prefs: sunnah({ monThu: true }) })), 'sunnah');
    expect(plan.map((n) => [n.key, localDay(n.fireAt), n.title])).toEqual([
      ['sunnah:fast:2026-12-03', '2026-12-02', 'Tomorrow is Thursday'],
      ['sunnah:fast:2026-12-07', '2026-12-06', 'Tomorrow is Monday'],
    ]);
    const t = prayerTimesFor(london, '2026-12-02', prayerSettings);
    const fire = Date.parse(plan[0].fireAt);
    expect(fire).toBeGreaterThan(t.maghrib.getTime());
    expect(hhmm(plan[0].fireAt) < '22:30').toBe(true);
    expect(plan[0].body).toBe("An optional Sunnah fast, if you're able.");
    expect(plan[0].channel).toBe('nudges');
  });

  it('remind of the white days, once per evening even when a Monday or Thursday overlaps', () => {
    const day12 = fromHijri({ year: 1448, month: 7, day: 12 });
    const now = new Date(`${day12}T05:00:00`);
    const plan = ofKind(planNotifications(input({ now, prefs: sunnah({ whiteDays: true, monThu: true }) })), 'sunnah');
    const white = plan.filter((n) => n.ref === 'whiteDays');
    expect(white.map((n) => n.title)).toEqual(['Tomorrow is 13 Rajab', 'Tomorrow is 14 Rajab', 'Tomorrow is 15 Rajab']);
    const targets = plan.map((n) => n.data.target);
    expect(new Set(targets).size).toBe(targets.length);
  });

  it('pauses fast nudges during an excused period', () => {
    const excused = [{ id: 'e', start: '2026-12-01', end: '2026-12-05', scope: 'salah_fasting' as const }];
    const plan = ofKind(planNotifications(input({ excused, prefs: sunnah({ monThu: true }) })), 'sunnah');
    expect(keys(plan)).toEqual(['sunnah:fast:2026-12-07']);
  });

  it("remind of Al-Kahf on Friday morning and the last hour before Maghrib", () => {
    const plan = ofKind(planNotifications(input({ prefs: sunnah({ friday: true }) })), 'sunnah');
    expect(keys(plan)).toEqual(['sunnah:friday:2026-12-04', 'sunnah:fridayDua:2026-12-04']);
    expect(plan[0].body).toBe('A good day for Surah Al-Kahf and salawat.');
    const maghrib = prayerTimesFor(london, '2026-12-04', prayerSettings).maghrib;
    expect(Date.parse(plan[1].fireAt)).toBe(maghrib.getTime() - 60 * 60_000);
    expect(hhmm(plan[0].fireAt) >= '08:00' && hhmm(plan[0].fireAt) <= '10:00').toBe(true);
  });

  it('mark the last ten nights of Ramadan, noting the odd ones', () => {
    const day19 = fromHijri({ year: 1448, month: 9, day: 19 });
    const now = new Date(`${day19}T12:00:00`);
    const plan = ofKind(planNotifications(input({ now, prefs: sunnah({ lastTenNights: true, monThu: true }) })), 'sunnah');
    const nights = plan.filter((n) => n.ref === 'lastTenNights');
    expect(nights.map((n) => n.title)).toEqual([21, 22, 23, 24, 25, 26].map((x) => `Night ${x} of Ramadan`));
    expect(nights[0].body).toBe('One of the odd nights. Time for night prayer and dua.');
    expect(nights[1].body).toBe('Time for night prayer and dua.');
    expect(localDay(nights[0].fireAt)).toBe(addDays(day19, 1));
    // No voluntary-fast nudges inside Ramadan.
    expect(plan.filter((n) => n.ref === 'monThu')).toHaveLength(0);
  });

  it('switch the night nudge to dhikr and dua during an excused period', () => {
    const day20 = fromHijri({ year: 1448, month: 9, day: 20 });
    const excused = [{ id: 'e', start: day20, end: null, scope: 'salah_fasting' as const }];
    const plan = planNotifications(input({ now: new Date(`${day20}T08:00:00`), excused, prefs: sunnah({ lastTenNights: true }) }));
    expect(ofKind(plan, 'sunnah')[0].body).toBe('One of the odd nights. Time for dhikr and dua.');
  });

  it('stop the night nudges on the last night when Ramadan has 29 days', () => {
    // Start of Shawwal 1448 tells us the last day of Ramadan.
    const eid = fromHijri({ year: 1448, month: 10, day: 1 });
    const lastDay = addDays(eid, -1);
    const plan = ofKind(planNotifications(input({ now: new Date(`${addDays(lastDay, -2)}T08:00:00`), prefs: sunnah({ lastTenNights: true }) })), 'sunnah');
    expect(plan.every((n) => localDay(n.fireAt) < lastDay)).toBe(true);
  });

  it('cover the first ten days of Dhul Hijjah and the Day of Arafah', () => {
    const day3 = fromHijri({ year: 1448, month: 12, day: 3 });
    const plan = ofKind(planNotifications(input({ now: new Date(`${day3}T05:00:00`), prefs: sunnah({ dhulHijjah: true, monThu: true }) })), 'sunnah');
    const morning = plan.filter((n) => n.ref === 'dhulHijjah').map((n) => n.title);
    expect(morning).toEqual([
      ...Array(6).fill('The first ten days of Dhul Hijjah'),
      'The Day of Arafah',
    ]);
    const arafahEve = plan.find((n) => n.ref === 'arafah')!;
    expect(arafahEve.title).toBe('Tomorrow is the Day of Arafah');
    expect(localDay(arafahEve.fireAt)).toBe(fromHijri({ year: 1448, month: 12, day: 8 }));
    // Eid (10th) gets no fast nudge, whatever weekday it is.
    expect(plan.some((n) => n.data.target === fromHijri({ year: 1448, month: 12, day: 10 }))).toBe(false);
  });

  it('remind of Ashura the evenings before 9 and 10 Muharram', () => {
    const day7 = fromHijri({ year: 1449, month: 1, day: 7 });
    const plan = ofKind(planNotifications(input({ now: new Date(`${day7}T05:00:00`), prefs: sunnah({ ashura: true }) })), 'sunnah');
    expect(plan.map((n) => n.title)).toEqual(['Tomorrow is 9 Muharram', 'Tomorrow is Ashura']);
    expect(localDay(plan[0].fireAt)).toBe(fromHijri({ year: 1449, month: 1, day: 8 }));
  });

  it('start the six fasts of Shawwal after Eid, never nudging a fast on Eid', () => {
    const eid = fromHijri({ year: 1448, month: 10, day: 1 });
    const plan = ofKind(planNotifications(input({ now: new Date(`${eid}T05:00:00`), prefs: sunnah({ shawwal: true, monThu: true }) })), 'sunnah');
    const shawwal = plan.filter((n) => n.ref === 'shawwal');
    expect(shawwal[0]).toMatchObject({ title: 'Six fasts of Shawwal', body: "Whenever you're ready, the six fasts can begin." });
    expect(localDay(shawwal[0].fireAt)).toBe(addDays(eid, 1));
    expect(plan.some((n) => n.data.target === eid)).toBe(false);
  });

  it('move out of quiet hours, or drop when nothing fits', () => {
    // Quiet from 17:30 (London winter: Isha + 30 is about 18:05): the nudge moves to
    // just before quiet hours begin, still after Maghrib.
    const plan = ofKind(planNotifications(input({ prefs: { ...sunnah({ monThu: true }), quietHours: { enabled: true, start: '17:30', end: '06:00' } } })), 'sunnah');
    expect(plan.length).toBe(2);
    expect(plan.every((n) => hhmm(n.fireAt) === '17:15')).toBe(true);
    // Quiet from 16:00 (before Maghrib + 10): no room, so no nudge.
    const none = ofKind(planNotifications(input({ prefs: { ...sunnah({ monThu: true }), quietHours: { enabled: true, start: '16:00', end: '06:00' } } })), 'sunnah');
    expect(none).toHaveLength(0);
  });
});

describe('Ramadan countdown', () => {
  it('nudges at 30, 10, 3 and 1 days, labelled as expected', () => {
    const p = prefs({ ramadanCountdown: true });
    const a = ofKind(planNotifications(input({ now: at(2027, 1, 8, 5), prefs: p })), 'ramadan');
    expect(a.map((n) => [n.title, localDay(n.fireAt)])).toEqual([['30 days until Ramadan', '2027-01-09']]);
    expect(a[0].body).toBe('Expected, subject to moon sighting.');
    const b = ofKind(planNotifications(input({ now: at(2027, 2, 4, 5), prefs: p })), 'ramadan');
    expect(b.map((n) => n.title)).toEqual(['3 days until Ramadan', 'Ramadan is expected tomorrow']);
    expect(ofKind(planNotifications(input({ now: at(2027, 2, 4, 5) })), 'ramadan')).toHaveLength(0);
  });

  it('follows the Hijri offset', () => {
    const plan = ofKind(planNotifications(input({ now: at(2027, 2, 4, 5), hijriOffset: -1, prefs: prefs({ ramadanCountdown: true }) })), 'ramadan');
    // A day later start: 3 days before 9 Feb is 6 Feb.
    expect(plan.map((n) => localDay(n.fireAt))).toEqual(['2027-02-06', '2027-02-08']);
  });

  it('goes first under the daily cap', () => {
    const many = Array.from({ length: 8 }, (_, i) => habit({ id: `h${i}`, reminders: [{ kind: 'clock', time: `${String(11 + i).padStart(2, '0')}:00` }] }));
    const plan = planNotifications(input({ now: at(2027, 1, 9, 5), habits: many, prefs: prefs({ ramadanCountdown: true }) }));
    const jan9 = plan.filter((n) => localDay(n.fireAt) === '2027-01-09' && (n.kind === 'habit' || n.kind === 'ramadan'));
    expect(jan9).toHaveLength(6);
    expect(jan9.some((n) => n.kind === 'ramadan')).toBe(true);
  });
});

describe('rollover and stability', () => {
  it('rolls the window forward across midnight', () => {
    const late = planNotifications(input({ now: at(2026, 12, 2, 23, 0) }));
    expect(late[0].key).toBe('prayer:2026-12-03:fajr');
    expect(keys(late)).toContain('prayer:2026-12-08:isha');
    expect(ofKind(late, 'checkIn')).toHaveLength(0);
    const early = planNotifications(input({ now: at(2026, 12, 3, 0, 5) }));
    expect(keys(early)).toContain('prayer:2026-12-09:isha');
    expect(keys(early)).toContain('checkIn:2026-12-03:fajr');
  });

  it('crosses month and year boundaries', () => {
    const plan = planNotifications(input({ now: at(2026, 12, 29, 5) }));
    expect(keys(plan)).toContain('prayer:2027-01-04:isha');
    expect(keys(plan)).not.toContain('prayer:2027-01-05:fajr');
  });

  it('is deterministic', () => {
    const a = planNotifications(input({ prefs: prefs({ prayerHeadsUpMin: 5, sunnah: { ...noSunnah, monThu: true, friday: true } }) }));
    const b = planNotifications(input({ prefs: prefs({ prayerHeadsUpMin: 5, sunnah: { ...noSunnah, monThu: true, friday: true } }) }));
    expect(b).toEqual(a);
  });

  it('works without a location: no prayer items, nudges at default times', () => {
    const plan = planNotifications(input({ location: null, prefs: prefs({ sunnah: { ...noSunnah, monThu: true, friday: true } }) }));
    expect(plan.every((n) => n.kind === 'sunnah')).toBe(true);
    expect(plan.map((n) => [n.key, hhmm(n.fireAt)])).toEqual([
      ['sunnah:fast:2026-12-03', '20:30'],
      ['sunnah:friday:2026-12-04', '08:30'],
      ['sunnah:fast:2026-12-07', '20:30'],
    ]);
  });
});

describe('language', () => {
  it('writes every notification in Urdu when asked', () => {
    const now = at(2026, 12, 2, 12, 30);
    const quran = habit({ id: 'quran', name: 'قرآن', reminders: [{ kind: 'prayer', prayer: 'isha', offsetMin: 10 }] });
    const plan = planNotifications(input({ now, language: 'ur', habits: [salah, quran], prefs: prefs({ prayerHeadsUpMin: 10, ramadanCountdown: true, sunnah: { ...noSunnah, monThu: true, friday: true } }) }));
    expect(plan.find((n) => n.key === 'prayer:2026-12-02:asr')).toMatchObject({ title: 'عصر', body: 'عصر کا وقت ہو گیا ہے۔' });
    expect(plan.find((n) => n.key === 'checkIn:2026-12-02:asr')?.title).toBe('عصر پڑھ لی؟');
    expect(plan.find((n) => n.key === 'habit:quran:2026-12-02:0')?.body).toBe('عشاء کے بعد: اس کا اچھا وقت ہے۔');
    expect(plan.find((n) => n.key === 'sunnah:fast:2026-12-03')?.title).toBe('کل جمعرات ہے');
    expect(plan.find((n) => n.key === 'prayer:2026-12-04:dhuhr')?.title).toBe('جمعہ');
    // Nothing English slipped through (Latin letters) apart from digits.
    expect(plan.every((n) => !/[A-Za-z]/.test(n.title + n.body))).toBe(true);
  });
});

describe('plannerInputFrom', () => {
  it('maps stored settings and drops habits archived by today', () => {
    const settings = {
      language: 'en' as const,
      hijriOffset: -1,
      notifications: prefs(),
      calcMethod: 'MoonsightingCommittee' as const,
      asrMethod: 'standard' as const,
      highLatRule: 'recommended' as const,
      prayerAdjustments: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 2, isha: 0 },
      lat: london.latitude,
      lng: london.longitude,
    };
    const archived = habit({ id: 'old', archivedOn: '2026-12-01' });
    const result = plannerInputFrom({ settings, habits: [salah, archived], logs: [], excused: [] }, WED_5AM);
    expect(result).toMatchObject({
      language: 'en',
      hijriOffset: -1,
      location: london,
      prayerSettings: { ...prayerSettings, adjustments: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 2, isha: 0 } },
    });
    expect(result.habits.map((h) => h.id)).toEqual(['salah']);
    expect(planNotifications(result).length).toBeGreaterThan(0);
    expect(toHijri('2026-12-02').year).toBe(1448);
  });
});
