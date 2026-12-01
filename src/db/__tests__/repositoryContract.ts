import type { MonthSummary } from '../../engine/summary';
import { parseBackup } from '../backup';
import { DEFAULT_SETTINGS } from '../settings';
import type { Repository } from '../repository';
import type { HabitRecord, JarRecord, LogRecord } from '../types';

/** Builders for records used across the db tests. */
export function habitRecord(over: Partial<HabitRecord> & { id: string }): HabitRecord {
  return {
    categoryKey: 'huquq_allah',
    kind: 'good',
    name: `Habit ${over.id}`,
    niyyah: '',
    schedule: { type: 'daily' },
    targetCount: 1,
    unit: null,
    marblePerUnit: false,
    shade: 0,
    reminders: [],
    isPreset: false,
    presetKey: null,
    createdOn: '2026-11-01',
    archivedOn: null,
    sort: 0,
    createdAt: '2026-11-01T08:00:00.000Z',
    updatedAt: '2026-11-01T08:00:00.000Z',
    ...over,
  };
}

export function logRecord(over: Partial<LogRecord> & { id: string; habitId: string }): LogRecord {
  return {
    localDate: '2026-12-01',
    hijriDate: '1448-06-11',
    type: 'done',
    count: 1,
    createdAt: '2026-12-01T08:00:00.000Z',
    undoneAt: null,
    repentedAt: null,
    ...over,
  };
}

export function jarRecord(over: Partial<JarRecord> & { periodKey: string }): JarRecord {
  return {
    periodType: 'gregorian',
    label: 'December 2026',
    openedAt: '2026-12-01T00:00:00.000Z',
    sealedAt: null,
    summary: null,
    ...over,
  };
}

const summary: MonthSummary = {
  periodKey: '2026-11',
  byCategory: { huquq_allah: 3, huquq_ibad: 1, body: 0, ilm: 0 },
  byKind: { good: 3, intended: 0, resisted: 1, slipped: 1, tawbah: 0, gold: 0, moon: 0 },
  bestHabitId: 'a',
  resisted: 1,
  tawbah: 0,
  fill: 0.25,
};

/** A small but complete data set touching every table. */
export function populate(repo: Repository): void {
  repo.updateSettings({ name: 'Amina', monthMode: 'hijri', notifications: { sunnah: { friday: true } } });
  repo.insertHabit(
    habitRecord({
      id: 'a',
      name: 'Five daily salah',
      targetCount: 5,
      marblePerUnit: true,
      excuseGroup: 'salah_fasting',
      unit: 'prayers',
      isPreset: true,
      presetKey: 'salah',
      reminders: [{ kind: 'prayer', prayer: 'fajr', offsetMin: 10 }],
    }),
  );
  repo.insertHabit(habitRecord({ id: 'b', kind: 'bad', categoryKey: 'huquq_ibad', sort: 1, niyyah: 'Guard the tongue' }));
  repo.insertLog(logRecord({ id: 'l1', habitId: 'a', count: 2 }));
  repo.insertLog(logRecord({ id: 'l3', habitId: 'a', prayer: 'asr', createdAt: '2026-12-01T15:30:00.000Z' }));
  repo.insertLog(logRecord({ id: 'l2', habitId: 'b', type: 'slipped', createdAt: '2026-12-01T09:00:00.000Z' }));
  repo.setLogRepented('l2', '2026-12-01T10:00:00.000Z');
  repo.insertExcused({ id: 'e1', start: '2026-11-20', end: '2026-11-24', scope: 'salah_fasting', reason: 'private', createdAt: '2026-11-20T00:00:00.000Z' });
  repo.upsertJar(jarRecord({ periodKey: '2026-11', label: 'November 2026', openedAt: '2026-11-01T00:00:00.000Z', sealedAt: '2026-12-01T00:00:00.000Z', summary }));
  repo.upsertJar(jarRecord({ periodKey: '2026-12' }));
  repo.saveMarblePositions('2026-11', [{ marbleId: 'good:a:2026-11-02:1', x: 10.5, y: 20.25, angle: 0.5 }]);
  repo.insertScheduledNotification({ osId: 'os1', kind: 'prayer', ref: 'fajr', fireAt: '2026-12-02T05:00:00.000Z' });
}

/** Runs the shared Repository behaviour tests against one implementation. */
export function describeRepositoryContract(name: string, make: () => Repository): void {
  describe(`${name} repository contract`, () => {
    let repo: Repository;
    beforeEach(() => {
      repo = make();
    });

    describe('settings', () => {
      it('starts from defaults', () => {
        expect(repo.getSettings()).toEqual(DEFAULT_SETTINGS);
      });

      it('merges patches, nested groups included, and persists them', () => {
        repo.updateSettings({ name: 'Yusuf', notifications: { quietHours: { start: '23:00' } } });
        const s = repo.updateSettings({ hijriOffset: 5, notifications: { sunnah: { monThu: true } } });
        expect(s.name).toBe('Yusuf');
        expect(s.hijriOffset).toBe(2);
        expect(s.notifications.quietHours).toEqual({ enabled: true, start: '23:00', end: '06:00' });
        expect(s.notifications.sunnah.monThu).toBe(true);
        expect(repo.getSettings()).toEqual(s);
      });
    });

    it('lists the four fixed categories in order', () => {
      expect(repo.listCategories().map((c) => c.key)).toEqual(['huquq_allah', 'huquq_ibad', 'body', 'ilm']);
      expect(repo.listCategories()[0].colourFamily).toBe('emerald');
    });

    describe('habits', () => {
      it('round-trips every field', () => {
        const h = habitRecord({
          id: 'h1',
          excuseGroup: 'salah_fasting',
          schedule: { type: 'weekdays', days: [1, 4] },
          reminders: [{ kind: 'clock', time: '07:30' }, { kind: 'prayer', prayer: 'isha', offsetMin: 15 }],
          unit: 'pages',
          targetCount: 2,
          isPreset: true,
          presetKey: 'quran',
        });
        repo.insertHabit(h);
        expect(repo.getHabit('h1')).toEqual(h);
        expect(repo.getHabit('missing')).toBeNull();
      });

      it('round-trips season, rule history and archived stretches, and clears them', () => {
        const h = habitRecord({
          id: 'f',
          season: 'ramadan',
          pastRules: [{ until: '2026-12-05', schedule: { type: 'daily' }, targetCount: 1, marblePerUnit: false }],
          pauses: [{ from: '2026-12-07', to: '2026-12-10' }],
        });
        repo.insertHabit(h);
        expect(repo.getHabit('f')).toEqual(h);
        const cleared = repo.updateHabit('f', { pastRules: undefined, pauses: [] }, '2026-12-11T00:00:00.000Z');
        expect(cleared.pastRules).toBeUndefined();
        expect(cleared.pauses).toBeUndefined();
        expect(repo.getHabit('f')).toEqual(cleared);
        expect(repo.getHabit('f')!.season).toBe('ramadan');
      });

      it('orders by sort and can hide archived habits', () => {
        repo.insertHabit(habitRecord({ id: 'x', sort: 2 }));
        repo.insertHabit(habitRecord({ id: 'y', sort: 0 }));
        repo.insertHabit(habitRecord({ id: 'z', sort: 1, archivedOn: '2026-11-15' }));
        expect(repo.listHabits().map((h) => h.id)).toEqual(['y', 'z', 'x']);
        expect(repo.listHabits({ includeArchived: false }).map((h) => h.id)).toEqual(['y', 'x']);
      });

      it('updates fields, clears the excuse group, and throws for a missing habit', () => {
        repo.insertHabit(habitRecord({ id: 'h', excuseGroup: 'salah_fasting' }));
        const u = repo.updateHabit('h', { name: 'Renamed', excuseGroup: undefined, targetCount: 3 }, '2026-12-02T00:00:00.000Z');
        expect(u.name).toBe('Renamed');
        expect(u.excuseGroup).toBeUndefined();
        expect(u.updatedAt).toBe('2026-12-02T00:00:00.000Z');
        expect(repo.getHabit('h')).toEqual(u);
        expect(() => repo.updateHabit('nope', { name: 'x' }, 'now')).toThrow();
      });

      it('deletes a habit together with its logs', () => {
        repo.insertHabit(habitRecord({ id: 'h' }));
        repo.insertHabit(habitRecord({ id: 'k' }));
        repo.insertLog(logRecord({ id: 'l1', habitId: 'h' }));
        repo.insertLog(logRecord({ id: 'l2', habitId: 'k' }));
        repo.deleteHabit('h');
        expect(repo.getHabit('h')).toBeNull();
        expect(repo.listLogs().map((l) => l.id)).toEqual(['l2']);
      });

      it('reorders listed habits first and keeps the rest after', () => {
        ['a', 'b', 'c', 'd'].forEach((id, i) => repo.insertHabit(habitRecord({ id, sort: i })));
        repo.reorderHabits(['c', 'a', 'ghost'], '2026-12-02T00:00:00.000Z');
        expect(repo.listHabits().map((h) => [h.id, h.sort])).toEqual([
          ['c', 0],
          ['a', 1],
          ['b', 2],
          ['d', 3],
        ]);
      });

      it('returns copies, so callers cannot mutate stored data', () => {
        repo.insertHabit(habitRecord({ id: 'h' }));
        const h = repo.getHabit('h')!;
        h.name = 'mutated';
        h.reminders.push({ kind: 'clock', time: '01:00' });
        expect(repo.getHabit('h')!.name).toBe('Habit h');
        expect(repo.getHabit('h')!.reminders).toEqual([]);
      });
    });

    describe('logs', () => {
      beforeEach(() => {
        repo.insertHabit(habitRecord({ id: 'h' }));
        repo.insertHabit(habitRecord({ id: 'k' }));
      });

      it('rejects a log for an unknown habit', () => {
        expect(() => repo.insertLog(logRecord({ id: 'l', habitId: 'ghost' }))).toThrow();
      });

      it('lists in creation order with habit and date filters', () => {
        repo.insertLog(logRecord({ id: 'l2', habitId: 'h', localDate: '2026-12-02', createdAt: '2026-12-02T08:00:00.000Z' }));
        repo.insertLog(logRecord({ id: 'l1', habitId: 'h', localDate: '2026-12-01', createdAt: '2026-12-01T08:00:00.000Z' }));
        repo.insertLog(logRecord({ id: 'l3', habitId: 'k', localDate: '2026-12-03', createdAt: '2026-12-03T08:00:00.000Z' }));
        expect(repo.listLogs().map((l) => l.id)).toEqual(['l1', 'l2', 'l3']);
        expect(repo.listLogs({ habitId: 'h' }).map((l) => l.id)).toEqual(['l1', 'l2']);
        expect(repo.listLogs({ from: '2026-12-02' }).map((l) => l.id)).toEqual(['l2', 'l3']);
        expect(repo.listLogs({ to: '2026-12-02', habitId: 'h' }).map((l) => l.id)).toEqual(['l1', 'l2']);
        expect(repo.getLog('l3')).toEqual(logRecord({ id: 'l3', habitId: 'k', localDate: '2026-12-03', createdAt: '2026-12-03T08:00:00.000Z' }));
      });

      it('undoes the latest active log of a habit on a date, one at a time', () => {
        repo.insertLog(logRecord({ id: 'a', habitId: 'h', createdAt: '2026-12-01T08:00:00.000Z' }));
        repo.insertLog(logRecord({ id: 'b', habitId: 'h', createdAt: '2026-12-01T09:00:00.000Z' }));
        repo.insertLog(logRecord({ id: 'other-day', habitId: 'h', localDate: '2026-11-30', createdAt: '2026-12-01T10:00:00.000Z' }));
        expect(repo.undoLatestLog('h', '2026-12-01', 'T1')?.id).toBe('b');
        expect(repo.undoLatestLog('h', '2026-12-01', 'T2')?.id).toBe('a');
        expect(repo.undoLatestLog('h', '2026-12-01', 'T3')).toBeNull();
        expect(repo.getLog('a')?.undoneAt).toBe('T2');
        expect(repo.getLog('other-day')?.undoneAt).toBeNull();
      });

      it('round-trips the prayer a salah log was for, and leaves it out when there is none', () => {
        repo.insertLog(logRecord({ id: 'p', habitId: 'h', prayer: 'maghrib' }));
        repo.insertLog(logRecord({ id: 'n', habitId: 'h', prayer: null }));
        repo.insertLog(logRecord({ id: 'o', habitId: 'h' }));
        expect(repo.getLog('p')?.prayer).toBe('maghrib');
        expect(repo.getLog('n')).not.toHaveProperty('prayer');
        expect(repo.getLog('o')).not.toHaveProperty('prayer');
        expect(repo.listLogs({ habitId: 'h' }).map((l) => l.prayer ?? null)).toEqual(['maghrib', null, null]);
      });

      it('undoes one log by id, once', () => {
        repo.insertLog(logRecord({ id: 'a', habitId: 'h', prayer: 'fajr', createdAt: '2026-12-01T05:00:00.000Z' }));
        repo.insertLog(logRecord({ id: 'b', habitId: 'h', prayer: 'dhuhr', createdAt: '2026-12-01T13:00:00.000Z' }));
        expect(repo.undoLog('a', 'T1')).toMatchObject({ id: 'a', undoneAt: 'T1', prayer: 'fajr' });
        expect(repo.undoLog('a', 'T2')).toBeNull();
        expect(repo.undoLog('missing', 'T3')).toBeNull();
        expect(repo.getLog('a')?.undoneAt).toBe('T1');
        expect(repo.getLog('b')?.undoneAt).toBeNull();
        // The latest-log undo still works around it.
        expect(repo.undoLatestLog('h', '2026-12-01', 'T4')?.id).toBe('b');
      });

      it('sets and clears repentance', () => {
        repo.insertLog(logRecord({ id: 's', habitId: 'h', type: 'slipped' }));
        expect(repo.setLogRepented('s', 'R')?.repentedAt).toBe('R');
        expect(repo.getLog('s')?.repentedAt).toBe('R');
        expect(repo.setLogRepented('s', null)?.repentedAt).toBeNull();
        expect(repo.setLogRepented('missing', 'R')).toBeNull();
      });
    });

    it('adds, updates, lists and deletes excused periods', () => {
      repo.insertExcused({ id: 'e2', start: '2026-12-05', end: null, scope: 'all', reason: null, createdAt: 'c2' });
      repo.insertExcused({ id: 'e1', start: '2026-12-01', end: null, scope: 'salah_fasting', reason: 'r', createdAt: 'c1' });
      expect(repo.listExcused().map((p) => p.id)).toEqual(['e1', 'e2']);
      expect(repo.updateExcused('e2', { end: '2026-12-07' })?.end).toBe('2026-12-07');
      expect(repo.updateExcused('nope', { end: '2026-12-07' })).toBeNull();
      repo.deleteExcused('e1');
      expect(repo.listExcused()).toEqual([
        { id: 'e2', start: '2026-12-05', end: '2026-12-07', scope: 'all', reason: null, createdAt: 'c2' },
      ]);
    });

    describe('jars and marble positions', () => {
      it('upserts, lists oldest first and stores the summary', () => {
        repo.upsertJar(jarRecord({ periodKey: '2026-12', openedAt: '2026-12-01T00:00:00.000Z' }));
        repo.upsertJar(jarRecord({ periodKey: '2026-11', openedAt: '2026-11-01T00:00:00.000Z' }));
        repo.upsertJar(jarRecord({ periodKey: '2026-11', openedAt: '2026-11-01T00:00:00.000Z', sealedAt: 'S', summary }));
        expect(repo.listJars().map((j) => j.periodKey)).toEqual(['2026-11', '2026-12']);
        expect(repo.getJar('2026-11')).toEqual(jarRecord({ periodKey: '2026-11', openedAt: '2026-11-01T00:00:00.000Z', sealedAt: 'S', summary }));
        expect(repo.getJar('1999-01')).toBeNull();
      });

      it('stores frozen capacity and the seal ceremony flag', () => {
        const units = { '2026-12-01': { unit: 0.02, volume: 0.06 } };
        repo.upsertJar(jarRecord({ periodKey: '2026-12', units }));
        expect(repo.getJar('2026-12')).toEqual(jarRecord({ periodKey: '2026-12', units }));
        repo.upsertJar(jarRecord({ periodKey: '2026-12', units, sealedAt: 'S', sealSeenAt: 'T' }));
        expect(repo.getJar('2026-12')).toMatchObject({ units, sealSeenAt: 'T' });
        repo.upsertJar(jarRecord({ periodKey: '2026-12', sealedAt: null }));
        expect(repo.getJar('2026-12')).toEqual(jarRecord({ periodKey: '2026-12' }));
      });

      it('replaces positions per jar and drops them with the jar', () => {
        repo.upsertJar(jarRecord({ periodKey: '2026-12' }));
        repo.saveMarblePositions('2026-12', [
          { marbleId: 'm2', x: 1, y: 2, angle: 0 },
          { marbleId: 'm1', x: 3, y: 4, angle: 1.5 },
        ]);
        expect(repo.loadMarblePositions('2026-12')).toEqual([
          { marbleId: 'm1', x: 3, y: 4, angle: 1.5 },
          { marbleId: 'm2', x: 1, y: 2, angle: 0 },
        ]);
        repo.saveMarblePositions('2026-12', [{ marbleId: 'm3', x: 5, y: 6, angle: 0 }]);
        expect(repo.loadMarblePositions('2026-12').map((p) => p.marbleId)).toEqual(['m3']);
        expect(() => repo.saveMarblePositions('ghost', [])).toThrow();
        repo.deleteJar('2026-12');
        expect(repo.getJar('2026-12')).toBeNull();
        expect(repo.loadMarblePositions('2026-12')).toEqual([]);
      });
    });

    it('tracks scheduled notifications', () => {
      repo.insertScheduledNotification({ osId: 'b', kind: 'habit', ref: 'h', fireAt: '2026-12-02T09:00:00.000Z' });
      repo.insertScheduledNotification({ osId: 'a', kind: 'prayer', ref: 'fajr', fireAt: '2026-12-02T05:00:00.000Z' });
      expect(repo.listScheduledNotifications().map((n) => n.osId)).toEqual(['a', 'b']);
      repo.deleteScheduledNotification('a');
      expect(repo.listScheduledNotifications().map((n) => n.osId)).toEqual(['b']);
      repo.replaceScheduledNotifications([{ osId: 'c', kind: 'checkin', ref: null, fireAt: '2026-12-03T05:00:00.000Z' }]);
      expect(repo.listScheduledNotifications()).toEqual([
        { osId: 'c', kind: 'checkin', ref: null, fireAt: '2026-12-03T05:00:00.000Z' },
      ]);
    });

    describe('export, import and delete', () => {
      it('exports everything as plain JSON that survives a round trip', () => {
        populate(repo);
        const data = repo.exportAll('2026-12-02T00:00:00.000Z');
        expect(data).toEqual(JSON.parse(JSON.stringify(data)));
        expect(data.format).toBe('mizan-backup');
        expect(data.habits).toHaveLength(2);
        expect(data.logs).toHaveLength(3);
        expect(data.logs.find((l) => l.id === 'l3')?.prayer).toBe('asr');
        expect(data.marblePositions).toEqual([
          { jarKey: '2026-11', marbleId: 'good:a:2026-11-02:1', x: 10.5, y: 20.25, angle: 0.5 },
        ]);
        expect(data).not.toHaveProperty('scheduledNotifications');

        const other = make();
        other.importAll(parseBackup(JSON.parse(JSON.stringify(data))));
        expect(other.exportAll('2026-12-02T00:00:00.000Z')).toEqual(data);
      });

      it('replaces existing data on import but keeps device notification ids', () => {
        populate(repo);
        const data = repo.exportAll('x');
        const other = make();
        other.insertHabit(habitRecord({ id: 'stale' }));
        other.insertScheduledNotification({ osId: 'keep', kind: 'prayer', ref: null, fireAt: 'f' });
        other.importAll(data);
        expect(other.getHabit('stale')).toBeNull();
        expect(other.listHabits().map((h) => h.id)).toEqual(['a', 'b']);
        expect(other.listScheduledNotifications().map((n) => n.osId)).toEqual(['keep']);
      });

      it('leaves data untouched when an import fails part-way', () => {
        populate(repo);
        const before = repo.exportAll('x');
        const broken = { ...before, logs: [...before.logs, logRecord({ id: 'bad', habitId: 'ghost' })] };
        expect(() => repo.importAll(broken)).toThrow();
        expect(repo.exportAll('x')).toEqual(before);
      });

      it('deletes everything but keeps categories and defaults', () => {
        populate(repo);
        repo.deleteAll();
        expect(repo.listHabits()).toEqual([]);
        expect(repo.listLogs()).toEqual([]);
        expect(repo.listExcused()).toEqual([]);
        expect(repo.listJars()).toEqual([]);
        expect(repo.listScheduledNotifications()).toEqual([]);
        expect(repo.getSettings()).toEqual(DEFAULT_SETTINGS);
        expect(repo.listCategories()).toHaveLength(4);
      });
    });
  });
}
