import { toHijri } from '../../calendar/hijri';
import { prayerLogsOn } from '../../prayer/today';
import { hijriDateKey } from '../createStore';
import { HabitValidationError } from '../habitFactory';
import { buildHabitChips, buildMonthReview, selectCurrentJar, selectShelf } from '../selectors';
import { habitId, makeTestStore, onboarded } from './helpers';

const chip = (t: ReturnType<typeof onboarded>, id: string) => {
  const s = t.store.getState();
  return buildHabitChips(s, s.today).find((c) => c.habit.id === id)!;
};

describe('init and onboarding', () => {
  it('loads defaults and opens no jar before onboarding', () => {
    const t = makeTestStore();
    const s = t.store.getState();
    expect(s.ready).toBe(true);
    expect(s.today).toBe('2026-12-01');
    expect(s.settings.onboarded).toBe(false);
    expect(s.categories).toHaveLength(4);
    expect(s.jars).toEqual([]);
  });

  it('creates preset habits, applies country defaults and opens the jar', () => {
    const t = makeTestStore();
    const res = t.store.getState().completeOnboarding({
      presetKeys: ['salah', 'quran', 'water', 'backbiting', 'unknown-key', 'salah'],
      settings: { name: 'Amina', countryCode: 'pk', lat: 24.86, lng: 67.0, city: 'Karachi' },
    });
    const s = t.store.getState();
    expect(res.habits.map((h) => h.presetKey)).toEqual(['salah', 'quran', 'water', 'backbiting']);
    expect(res.overSoftCap).toBe(false);
    expect(s.settings).toMatchObject({ onboarded: true, calcMethod: 'Karachi', asrMethod: 'hanafi', countryCode: 'PK' });
    expect(s.habits.map((h) => h.sort)).toEqual([0, 1, 2, 3]);
    // Two habits in the same category get different shades.
    const [salah, quran] = s.habits;
    expect(salah.shade).not.toBe(quran.shade);
    expect(salah).toMatchObject({ targetCount: 5, marblePerUnit: true, excuseGroup: 'salah_fasting', isPreset: true });
    expect(s.jars.map((j) => [j.periodKey, j.label, j.sealedAt])).toEqual([['2026-12', 'December 2026', null]]);
  });

  it('opens a Hijri jar when the user picks the Hijri month', () => {
    const t = makeTestStore();
    t.store.getState().completeOnboarding({ presetKeys: ['salah'], settings: { monthMode: 'hijri' } });
    const h = toHijri('2026-12-01');
    const key = `${h.year}-${String(h.month).padStart(2, '0')}`;
    const jar = selectCurrentJar(t.store.getState());
    expect(jar.period.key).toBe(key);
    expect(jar.period.mode).toBe('hijri');
    expect(jar.label).toMatch(/ \d{4}$/);
    expect(t.store.getState().jars.map((j) => j.periodKey)).toEqual([key]);
  });
});

describe('logging', () => {
  it('drops one marble per prayer and keeps counting past the target', () => {
    const t = onboarded();
    const id = habitId(t, 'salah');
    const outcomes = [1, 2, 3, 4, 5, 6].map(() => t.store.getState().logDone(id));
    expect(outcomes.map((o) => o.targetMetNow)).toEqual([false, false, false, false, true, false]);
    expect(outcomes[5].chip).toMatchObject({ units: 6, target: 5, met: true, progress: 1 });
    const jar = selectCurrentJar(t.store.getState());
    expect(jar.marbles.filter((m) => m.habitId === id)).toHaveLength(5);
  });

  it('drops a single marble when a count habit meets its target', () => {
    const t = onboarded();
    const id = habitId(t, 'water');
    t.store.getState().logDone(id, 3);
    expect(chip(t, id)).toMatchObject({ units: 3, target: 8, met: false, progress: 3 / 8 });
    const o = t.store.getState().logDone(id, 5);
    expect(o.targetMetNow).toBe(true);
    t.store.getState().logDone(id, 2);
    expect(chip(t, id).units).toBe(10);
    expect(selectCurrentJar(t.store.getState()).marbles.filter((m) => m.habitId === id)).toHaveLength(1);
  });

  it('rejects the wrong kind of log and bad counts', () => {
    const t = onboarded();
    const s = t.store.getState();
    expect(() => s.logDone(habitId(t, 'backbiting'))).toThrow(/bad habit/);
    expect(() => s.logResisted(habitId(t, 'salah'))).toThrow(/good habit/);
    expect(() => s.logDone(habitId(t, 'salah'), 0)).toThrow(HabitValidationError);
    expect(() => s.logDone('ghost')).toThrow(/not found/);
  });

  it('stores the Hijri date with the offset in force at log time', () => {
    const t = onboarded();
    const id = habitId(t, 'salah');
    const a = t.store.getState().logDone(id).log;
    t.store.getState().setSettings({ hijriOffset: 1 });
    const b = t.store.getState().logDone(id).log;
    expect(a.hijriDate).toBe(hijriDateKey('2026-12-01', 0));
    expect(b.hijriDate).toBe(hijriDateKey('2026-12-01', 1));
    expect(a.hijriDate).not.toBe(b.hijriDate);
    // Stored logs keep the date they were written with.
    expect(t.repo.getLog(a.id)?.hijriDate).toBe(a.hijriDate);
  });

  it('logs after midnight land on the new day even before any timer fires', () => {
    const t = onboarded();
    const id = habitId(t, 'salah');
    t.setNow('2026-12-01', '23:59');
    expect(t.store.getState().logDone(id).log.localDate).toBe('2026-12-01');
    t.setNow('2026-12-02', '00:01');
    expect(t.store.getState().logDone(id).log.localDate).toBe('2026-12-02');
    expect(t.store.getState().today).toBe('2026-12-02');
  });

  it('records resisted and slipped, hazes the glass, and clears it with tawbah', () => {
    const t = onboarded();
    const id = habitId(t, 'backbiting');
    t.store.getState().logResisted(id);
    const slip = t.store.getState().logSlipped(id).log;
    t.store.getState().logSlipped(id);
    expect(chip(t, id)).toMatchObject({ resisted: 1, slipped: 2, met: false });
    expect(chip(t, id).unrepentedSlipLogIds).toHaveLength(2);
    expect(selectCurrentJar(t.store.getState()).haze).toBe(2);

    const repented = t.store.getState().makeTawbah(slip.id);
    expect(repented.repentedAt).not.toBeNull();
    expect(t.store.getState().makeTawbah(slip.id)).toEqual(repented);
    const jar = selectCurrentJar(t.store.getState());
    expect(jar.haze).toBe(1);
    expect(jar.marbles.find((m) => m.logId === slip.id)?.kind).toBe('tawbah');
    expect(chip(t, id).unrepentedSlipLogIds).not.toContain(slip.id);
    expect(() => t.store.getState().makeTawbah(t.store.getState().logResisted(id).log.id)).toThrow(/slipped/);
  });

  it('logs an intention once, and a done deed replaces its marble', () => {
    const t = onboarded(['adhkar_morning']);
    const id = habitId(t, 'adhkar_morning');
    const first = t.store.getState().logIntended(id);
    const again = t.store.getState().logIntended(id);
    expect(again.log.id).toBe(first.log.id);
    expect(selectCurrentJar(t.store.getState()).marbles.map((m) => m.kind)).toEqual(['intended']);
    t.store.getState().logDone(id);
    expect(selectCurrentJar(t.store.getState()).marbles.map((m) => m.kind)).toEqual(['good']);
  });

  it('earns a gold marble on the seventh day in a row', () => {
    const t = onboarded(['adhkar_morning']);
    const id = habitId(t, 'adhkar_morning');
    const gold: boolean[] = [];
    for (let i = 0; i < 7; i++) {
      gold.push(t.store.getState().logDone(id).goldEarned);
      t.advanceDays(1);
    }
    expect(gold).toEqual([false, false, false, false, false, false, true]);
    t.store.getState().refreshToday();
    expect(chip(t, id).streak).toBe(7);
    expect(selectCurrentJar(t.store.getState()).marbles.filter((m) => m.kind === 'gold')).toHaveLength(1);
  });
});

describe('undo', () => {
  it('undoes the latest log today, one per long-press', () => {
    const t = onboarded();
    const id = habitId(t, 'water');
    t.store.getState().logDone(id, 4);
    t.store.getState().logDone(id, 4);
    expect(chip(t, id).met).toBe(true);
    expect(t.store.getState().undoToday(id)?.count).toBe(4);
    expect(chip(t, id)).toMatchObject({ units: 4, met: false, canUndo: true });
    t.store.getState().undoToday(id);
    expect(chip(t, id)).toMatchObject({ units: 0, canUndo: false });
    expect(t.store.getState().undoToday(id)).toBeNull();
    // Undone logs are kept, not deleted.
    expect(t.store.getState().logs.filter((l) => l.habitId === id)).toHaveLength(2);
  });

  it('cannot undo a previous day', () => {
    const t = onboarded();
    const id = habitId(t, 'salah');
    const log = t.store.getState().logDone(id).log;
    t.advanceDays(1);
    expect(t.store.getState().undoToday(id)).toBeNull();
    expect(t.repo.getLog(log.id)?.undoneAt).toBeNull();
  });
});

describe('per-prayer salah logging', () => {
  const goodIds = (t: ReturnType<typeof onboarded>, id: string) =>
    selectCurrentJar(t.store.getState())
      .marbles.filter((m) => m.kind === 'good' && m.habitId === id)
      .map((m) => m.id);

  it('tags a log with its prayer and keeps the in-order marble ids', () => {
    const t = onboarded();
    const id = habitId(t, 'salah');
    const asr = t.store.getState().logPrayer(id, 'asr');
    expect(asr?.log.prayer).toBe('asr');
    expect(t.repo.getLog(asr!.log.id)?.prayer).toBe('asr');
    const fajr = t.store.getState().logDone(id, 1, { prayer: 'fajr' });
    expect(fajr.log.prayer).toBe('fajr');
    expect(prayerLogsOn(t.store.getState().logs, id, '2026-12-01')).toEqual({
      fajr: fajr.log.id,
      dhuhr: null,
      asr: asr!.log.id,
      maghrib: null,
      isha: null,
    });
    // Marbles are numbered by unit, whichever prayer each unit was for.
    expect(goodIds(t, id)).toEqual([`good:${id}:2026-12-01:1`, `good:${id}:2026-12-01:2`]);
    expect(chip(t, id)).toMatchObject({ units: 2, met: false });
  });

  it('refuses to log a prayer twice, and an unknown prayer', () => {
    const t = onboarded();
    const id = habitId(t, 'salah');
    expect(t.store.getState().logPrayer(id, 'maghrib')).not.toBeNull();
    expect(t.store.getState().logPrayer(id, 'maghrib')).toBeNull();
    expect(chip(t, id).units).toBe(1);
    expect(() => t.store.getState().logPrayer(id, 'sunrise' as never)).toThrow(/Unknown prayer/);
    expect(() => t.store.getState().logDone(id, 1, { prayer: 'tahajjud' as never })).toThrow(/Unknown prayer/);
  });

  it('undoes exactly the prayer asked for; the newest marble id is the one that goes', () => {
    const t = onboarded();
    const id = habitId(t, 'salah');
    const s = () => t.store.getState();
    s().logPrayer(id, 'fajr');
    const dhuhr = s().logPrayer(id, 'dhuhr')!;
    s().logPrayer(id, 'asr');
    const undone = s().undoPrayer(id, 'dhuhr');
    expect(undone).toMatchObject({ id: dhuhr.log.id, prayer: 'dhuhr' });
    expect(undone?.undoneAt).not.toBeNull();
    const logged = prayerLogsOn(s().logs, id, s().today);
    expect([logged.fajr !== null, logged.dhuhr, logged.asr !== null]).toEqual([true, null, true]);
    expect(goodIds(t, id)).toEqual([`good:${id}:2026-12-01:1`, `good:${id}:2026-12-01:2`]);
    expect(s().undoPrayer(id, 'dhuhr')).toBeNull();
    expect(s().undoPrayer(id, 'isha')).toBeNull();
    // Nothing is deleted.
    expect(s().logs.filter((l) => l.habitId === id)).toHaveLength(3);
  });

  it('reads older untagged logs in order and fills around tagged ones', () => {
    const t = onboarded();
    const id = habitId(t, 'salah');
    const s = () => t.store.getState();
    s().logDone(id); // before per-prayer logging: no prayer
    s().logPrayer(id, 'asr');
    const logged = prayerLogsOn(s().logs, id, s().today);
    expect(Object.entries(logged).filter(([, v]) => v).map(([k]) => k)).toEqual(['fajr', 'asr']);
    // Fajr is taken by the old log, so it can't be logged again.
    expect(s().logPrayer(id, 'fajr')).toBeNull();
    expect(s().logPrayer(id, 'dhuhr')).not.toBeNull();
    expect(chip(t, id).units).toBe(3);
  });
});

describe('habits', () => {
  it('warns past the soft cap of 12 but never blocks', () => {
    const t = onboarded([]);
    const results = Array.from({ length: 13 }, (_, i) =>
      t.store.getState().addHabit({ name: `Habit ${i}`, categoryKey: 'ilm', kind: 'good' }),
    );
    expect(results[11]).toMatchObject({ activeCount: 12, overSoftCap: false });
    expect(results[12]).toMatchObject({ activeCount: 13, overSoftCap: true });
    expect(t.store.getState().habits).toHaveLength(13);
  });

  it('normalises input and validates names', () => {
    const t = onboarded([]);
    const { habit } = t.store.getState().addHabit({
      name: '  Smoking ',
      categoryKey: 'body',
      kind: 'bad',
      targetCount: 4,
      schedule: { type: 'weekdays', days: [1] },
      reminders: [{ kind: 'clock', time: '9:00' }, { kind: 'clock', time: '21:00' }],
    });
    expect(habit).toMatchObject({ name: 'Smoking', targetCount: 1, schedule: { type: 'daily' }, reminders: [{ kind: 'clock', time: '21:00' }] });
    expect(() => t.store.getState().addHabit({ name: ' ', categoryKey: 'body', kind: 'good' })).toThrow(HabitValidationError);
    expect(() => t.store.getState().addHabit({ name: ' ', categoryKey: 'body', kind: 'good' })).toThrow(
      expect.objectContaining({ code: 'name_required' }),
    );
    expect(() =>
      t.store.getState().addHabit({ name: 'Fast', categoryKey: 'huquq_allah', kind: 'good', schedule: { type: 'weekdays', days: [] } }),
    ).toThrow(expect.objectContaining({ code: 'no_days' }));
  });

  it('updates habits, keeps kind fixed once logged, and re-shades on a category move', () => {
    const t = onboarded(['salah', 'quran', 'water']);
    const quran = habitId(t, 'quran');
    const water = t.store.getState().habits.find((h) => h.presetKey === 'water')!;
    const moved = t.store.getState().updateHabit(quran, { categoryKey: 'body', niyyah: ' For Allah ' });
    expect(moved.niyyah).toBe('For Allah');
    expect(moved.shade).not.toBe(water.shade);
    t.store.getState().logDone(quran);
    expect(() => t.store.getState().updateHabit(quran, { kind: 'bad' })).toThrow(
      expect.objectContaining({ name: 'HabitValidationError', code: 'kind_locked' }),
    );
  });

  it('archives (keeping history), restores and deletes', () => {
    const t = onboarded(['salah', 'quran']);
    const id = habitId(t, 'quran');
    t.store.getState().logDone(id, 2);
    const archived = t.store.getState().archiveHabit(id);
    expect(archived.archivedOn).toBe('2026-12-02'); // logged today, so today still counts
    expect(buildHabitChips(t.store.getState(), '2026-12-01').map((c) => c.habit.presetKey)).toEqual(['salah']);
    expect(selectCurrentJar(t.store.getState()).marbles.some((m) => m.habitId === id)).toBe(true);
    expect(() => t.store.getState().logDone(id)).not.toThrow();

    t.advanceDays(1);
    expect(() => t.store.getState().logDone(id)).toThrow(/archived/);
    const restored = t.store.getState().restoreHabit(id);
    expect(restored.habit.archivedOn).toBeNull();

    t.store.getState().deleteHabit(id);
    expect(t.store.getState().habits.map((h) => h.presetKey)).toEqual(['salah']);
    expect(t.store.getState().logs.some((l) => l.habitId === id)).toBe(false);
  });

  it('reorders habits', () => {
    const t = onboarded(['salah', 'quran', 'water']);
    t.store.getState().reorderHabits([habitId(t, 'water'), habitId(t, 'salah')]);
    expect(t.store.getState().habits.map((h) => h.presetKey)).toEqual(['water', 'salah', 'quran']);
  });
});

describe('excused periods', () => {
  it('pauses salah habits only for the salah/fasting scope', () => {
    const t = onboarded(['salah', 'quran']);
    const p = t.store.getState().startExcused({ scope: 'salah_fasting', reason: '  private  ' });
    expect(p).toMatchObject({ start: '2026-12-01', end: null, reason: 'private' });
    expect(t.store.getState().startExcused({ scope: 'salah_fasting' }).id).toBe(p.id);
    expect(chip(t, habitId(t, 'salah')).excused).toBe(true);
    expect(chip(t, habitId(t, 'quran')).excused).toBe(false);

    t.advanceDays(2);
    const ended = t.store.getState().endExcused(p.id);
    expect(ended.end).toBe('2026-12-03');
    t.advanceDays(1);
    t.store.getState().refreshToday();
    expect(chip(t, habitId(t, 'salah')).excused).toBe(false);

    expect(t.store.getState().updateExcused(p.id, { end: '2026-11-01' }).end).toBe('2026-12-01');
    t.store.getState().deleteExcused(p.id);
    expect(t.store.getState().excused).toEqual([]);
  });
});

describe('month end', () => {
  it('seals the finished month on the first open of the new one', () => {
    const t = onboarded(['salah', 'backbiting']);
    t.setNow('2026-12-31');
    t.store.getState().logDone(habitId(t, 'salah'), 5);
    t.store.getState().logResisted(habitId(t, 'backbiting'));
    t.setNow('2027-01-01', '00:05');

    const sealed = t.store.getState().sealPendingJars();
    expect(sealed.map((j) => j.periodKey)).toEqual(['2026-12']);
    expect(sealed[0]).toMatchObject({ label: 'December 2026', summary: { periodKey: '2026-12', resisted: 1 } });
    expect(sealed[0].summary!.byKind.good).toBe(5);
    expect(t.store.getState().justSealed.map((j) => j.periodKey)).toEqual(['2026-12']);
    expect(t.store.getState().sealPendingJars()).toEqual([]);

    const jars = t.store.getState().jars;
    expect(jars.map((j) => [j.periodKey, Boolean(j.sealedAt)])).toEqual([
      ['2026-12', true],
      ['2027-01', false],
    ]);
    expect(selectCurrentJar(t.store.getState()).marbles).toEqual([]);
    expect(selectShelf(t.store.getState())).toEqual([{ mode: 'gregorian', year: 2026, jars: [jars[0]] }]);

    t.store.getState().acknowledgeSealed();
    expect(t.store.getState().justSealed).toEqual([]);
  });

  it('seals through refreshToday and on init after a long absence', () => {
    const t = onboarded(['salah']);
    t.store.getState().logDone(habitId(t, 'salah'));
    t.setNow('2027-03-10');
    expect(t.store.getState().refreshToday()).toBe(true);
    expect(t.store.getState().jars.map((j) => j.periodKey)).toEqual(['2026-12', '2027-03']);
  });

  it('does not shelve an empty month', () => {
    const t = onboarded(['salah']);
    t.setNow('2027-01-02');
    t.store.getState().refreshToday();
    expect(t.store.getState().jars.map((j) => j.periodKey)).toEqual(['2027-01']);
    expect(t.store.getState().justSealed).toEqual([]);
  });

  it('drops the running jar when the month mode changes', () => {
    const t = onboarded(['salah']);
    t.store.getState().logDone(habitId(t, 'salah'));
    t.store.getState().setSettings({ monthMode: 'hijri' });
    const jars = t.store.getState().jars;
    expect(jars).toHaveLength(1);
    expect(jars[0].periodType).toBe('hijri');
    // The marble still shows: marbles come from logs, not jar rows.
    expect(selectCurrentJar(t.store.getState()).marbles).toHaveLength(1);
  });

  it('builds a month review from logs, including tawbah made after the seal', () => {
    const t = onboarded(['salah', 'backbiting']);
    const salah = habitId(t, 'salah');
    const bad = habitId(t, 'backbiting');
    t.store.getState().logDone(salah, 5);
    const slip = t.store.getState().logSlipped(bad).log;
    t.store.getState().logResisted(bad);
    t.setNow('2027-01-01');
    t.store.getState().refreshToday();
    expect(t.store.getState().jars[0].summary!.tawbah).toBe(0);

    t.store.getState().makeTawbah(slip.id);
    const review = buildMonthReview(t.store.getState(), '2026-12');
    expect(review.label).toBe('December 2026');
    expect(review.summary).toMatchObject({ tawbah: 1, resisted: 1 });
    expect(review.bestHabit?.id).toBe(salah);
    expect(review.habits.find((h) => h.habit.id === salah)).toMatchObject({ expected: 31, met: 1 });
    expect(review.marbles.filter((m) => m.kind === 'good')).toHaveLength(5);
  });
});

describe('selectors', () => {
  it('keeps the current jar reference while its inputs are unchanged', () => {
    const t = onboarded();
    const a = selectCurrentJar(t.store.getState());
    t.store.getState().acknowledgeSealed();
    expect(selectCurrentJar(t.store.getState())).toBe(a);
    t.store.getState().logDone(habitId(t, 'salah'));
    expect(selectCurrentJar(t.store.getState())).not.toBe(a);
  });

  it('marks unscheduled days on chips', () => {
    const t = onboarded(['halaqah']); // Fridays only
    const s = t.store.getState();
    expect(buildHabitChips(s, '2026-12-01')[0].scheduled).toBe(false); // Tuesday
    expect(buildHabitChips(s, '2026-12-04')[0].scheduled).toBe(true); // Friday
  });
});

describe('backup and delete', () => {
  it('exports, wipes and restores the whole state', () => {
    const t = onboarded();
    t.store.getState().logDone(habitId(t, 'salah'), 3);
    t.store.getState().startExcused({ scope: 'all' });
    t.store.getState().saveMarblePositions('2026-12', [{ marbleId: 'm', x: 1, y: 2, angle: 0 }]);
    const backup = JSON.parse(JSON.stringify(t.store.getState().exportBackup()));

    t.store.getState().deleteEverything();
    let s = t.store.getState();
    expect(s.settings.onboarded).toBe(false);
    expect([s.habits, s.logs, s.excused, s.jars]).toEqual([[], [], [], []]);

    t.store.getState().importBackup(backup);
    s = t.store.getState();
    expect(s.settings).toMatchObject({ onboarded: true, name: 'Amina' });
    expect(s.habits).toHaveLength(3);
    expect(s.logs).toHaveLength(1);
    expect(s.excused).toHaveLength(1);
    expect(s.loadMarblePositions('2026-12')).toEqual([{ marbleId: 'm', x: 1, y: 2, angle: 0 }]);
  });

  it('rejects a broken backup without touching data', () => {
    const t = onboarded();
    expect(() => t.store.getState().importBackup({ format: 'nope' })).toThrow();
    expect(t.store.getState().habits).toHaveLength(3);
  });
});
