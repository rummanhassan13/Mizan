import { createMizanStore } from '../createStore';
import { selectCurrentJar } from '../selectors';
import { habitId, onboarded } from './helpers';

const sizesById = (t: ReturnType<typeof onboarded>) =>
  Object.fromEntries(selectCurrentJar(t.store.getState()).marbles.map((m) => [m.id, m.size]));

describe('editing a habit with history', () => {
  it('a new target applies from today; past days keep their marbles, sizes and streak', () => {
    const t = onboarded(['adhkar_morning', 'water']);
    const id = habitId(t, 'adhkar_morning');
    for (let i = 0; i < 5; i++) {
      t.store.getState().logDone(id);
      t.advanceDays(1);
    }
    t.store.getState().refreshToday();
    const before = sizesById(t);
    expect(Object.keys(before)).toHaveLength(5);

    const saved = t.store.getState().updateHabit(id, { targetCount: 3 });
    expect(saved.targetCount).toBe(3);
    expect(saved.pastRules).toEqual([{ until: '2026-12-05', schedule: { type: 'daily' }, targetCount: 1, marblePerUnit: false }]);
    expect(sizesById(t)).toEqual(before);

    // Editing again the same day keeps one entry; going back to the old rules drops it.
    expect(t.store.getState().updateHabit(id, { targetCount: 4 }).pastRules).toHaveLength(1);
    expect(t.store.getState().updateHabit(id, { targetCount: 1 }).pastRules).toBeUndefined();
  });

  it('a habit created today is simply rewritten', () => {
    const t = onboarded(['quran']);
    const saved = t.store.getState().updateHabit(habitId(t, 'quran'), { targetCount: 5, marblePerUnit: true });
    expect(saved.pastRules).toBeUndefined();
  });

  it('turning marble-per-unit on keeps the ids of past marbles', () => {
    const t = onboarded(['quran']);
    const id = habitId(t, 'quran');
    t.store.getState().logDone(id, 2);
    t.advanceDays(1);
    t.store.getState().updateHabit(id, { marblePerUnit: true });
    expect(Object.keys(sizesById(t))).toEqual([`good:${id}:2026-12-01`]);
  });

  it('restoring keeps the archived stretch, so past marbles keep their sizes', () => {
    const t = onboarded(['adhkar_morning', 'adhkar_evening']);
    const a = habitId(t, 'adhkar_morning');
    const b = habitId(t, 'adhkar_evening');
    t.store.getState().logDone(a);
    t.store.getState().logDone(b);
    t.advanceDays(1);
    t.store.getState().archiveHabit(b);
    for (let i = 0; i < 5; i++) {
      t.store.getState().logDone(a);
      t.advanceDays(1);
    }
    t.store.getState().refreshToday();
    const before = sizesById(t);
    const restored = t.store.getState().restoreHabit(b).habit;
    expect(restored.archivedOn).toBeNull();
    expect(restored.pauses).toEqual([{ from: '2026-12-02', to: '2026-12-07' }]);
    expect(sizesById(t)).toEqual(before);
  });
});

describe('frozen capacity', () => {
  it('ending or deleting an excused period leaves marbles already in the jar alone', () => {
    const t = onboarded(['salah', 'adhkar_morning']);
    const dhikr = habitId(t, 'adhkar_morning');
    const salah = habitId(t, 'salah');
    t.store.getState().logDone(salah, 5);
    t.store.getState().logDone(dhikr);
    t.advanceDays(1);
    const period = t.store.getState().startExcused({ scope: 'salah_fasting' });
    for (let i = 0; i < 4; i++) {
      t.store.getState().logDone(dhikr);
      t.advanceDays(1);
    }
    t.store.getState().logDone(dhikr);
    const before = sizesById(t);
    t.store.getState().endExcused(period.id);
    expect(sizesById(t)).toEqual(before);
    t.store.getState().deleteExcused(period.id);
    expect(sizesById(t)).toEqual(before);
  });

  it('a habit added after today’s first marble does not resize it', () => {
    const t = onboarded(['adhkar_morning']);
    t.store.getState().logDone(habitId(t, 'adhkar_morning'));
    const before = sizesById(t);
    t.store.getState().addHabit({ name: 'Walk', categoryKey: 'body', kind: 'good' });
    expect(sizesById(t)).toEqual(before);
  });
});

describe('Ramadan presets', () => {
  it('are stored with their season and get no capacity outside Ramadan', () => {
    const t = onboarded(['ramadan_fast', 'adhkar_morning']);
    const fast = t.store.getState().habits.find((h) => h.presetKey === 'ramadan_fast')!;
    expect(fast.season).toBe('ramadan');
    t.store.getState().logDone(habitId(t, 'adhkar_morning'));
    // December 2026 has no Ramadan days, so the one daily habit alone sizes the jar.
    const [m] = selectCurrentJar(t.store.getState()).marbles;
    expect(m.size).toBeCloseTo(1 / (31 + 4), 10);
  });
});

describe('seal ceremony', () => {
  it('survives a seal made by another JS context (the background task) until acknowledged', () => {
    const t = onboarded(['salah']);
    t.store.getState().logDone(habitId(t, 'salah'));
    t.setNow('2027-01-01', '03:00');

    // The background task opens its own store on the same database and seals December.
    const background = createMizanStore({ repo: t.repo, now: () => new Date(2027, 0, 1, 3, 0) });
    background.getState().init();
    expect(background.getState().jars.find((j) => j.periodKey === '2026-12')?.sealedAt).toBeTruthy();

    // The user opens the app later in a fresh context.
    const app = createMizanStore({ repo: t.repo, now: () => new Date(2027, 0, 1, 8, 0) });
    app.getState().init();
    expect(app.getState().justSealed.map((j) => j.periodKey)).toEqual(['2026-12']);
    app.getState().acknowledgeSealed();
    expect(app.getState().justSealed).toEqual([]);

    const again = createMizanStore({ repo: t.repo, now: () => new Date(2027, 0, 1, 9, 0) });
    again.getState().init();
    expect(again.getState().justSealed).toEqual([]);
  });

  it('a jar reopened by a Hijri offset change leaves the ceremony queue', () => {
    const t = onboarded(['salah']);
    t.store.getState().setSettings({ monthMode: 'hijri' });
    // Find a 29th or 30th of a Hijri month where +1 day moves into the next month.
    const s = t.store.getState();
    const key = selectCurrentJar(s).period.key;
    const days = selectCurrentJar(s).period.days;
    // A marble a few days before the month's last day, which is "today".
    t.setNow(days[days.length - 3]);
    t.store.getState().logDone(habitId(t, 'salah'));
    t.setNow(days[days.length - 1]);
    t.store.getState().refreshToday();
    t.store.getState().setSettings({ hijriOffset: 1 });
    expect(t.store.getState().justSealed.map((j) => j.periodKey)).toEqual([key]);
    t.store.getState().setSettings({ hijriOffset: 0 });
    expect(t.store.getState().justSealed).toEqual([]);
    const reopened = t.store.getState().jars.find((j) => j.periodKey === key)!;
    expect(reopened.sealedAt).toBeNull();
    // Only lived days stay frozen; today and later follow new edits again.
    expect(Object.keys(reopened.units ?? {}).every((d) => d < days[days.length - 1])).toBe(true);
  });
});
