import { BackupError, parseBackup } from '../backup';
import { createMemoryRepository } from '../memoryRepo';
import {
  DEFAULT_SETTINGS,
  isClockTime,
  mergeSettings,
  prayerSettingsFrom,
  settingsFromStored,
  withCountryDefaults,
} from '../settings';
import { populate } from './repositoryContract';

describe('settings', () => {
  it('keeps the Ramadan first-day answers and drops malformed ones', () => {
    expect(DEFAULT_SETTINGS.ramadanConfirmedYear).toBeNull();
    expect(DEFAULT_SETTINGS.ramadanPromptDismissedOn).toBeNull();
    const ok = mergeSettings(DEFAULT_SETTINGS, { ramadanConfirmedYear: 1448, ramadanPromptDismissedOn: '2027-02-08' });
    expect(ok).toMatchObject({ ramadanConfirmedYear: 1448, ramadanPromptDismissedOn: '2027-02-08' });
    const bad = settingsFromStored({ ramadanConfirmedYear: 'soon', ramadanPromptDismissedOn: 'yesterday' });
    expect(bad).toMatchObject({ ramadanConfirmedYear: null, ramadanPromptDismissedOn: null });
    expect(mergeSettings(ok, { ramadanConfirmedYear: null }).ramadanConfirmedYear).toBeNull();
  });

  it('merges one level deep without touching the base', () => {
    const next = mergeSettings(DEFAULT_SETTINGS, {
      prayerAdjustments: { maghrib: 3 },
      notifications: { prayerHeadsUpMin: 10, sunnah: { ashura: true } },
    });
    expect(next.prayerAdjustments).toEqual({ fajr: 0, dhuhr: 0, asr: 0, maghrib: 3, isha: 0 });
    expect(next.notifications.prayerHeadsUpMin).toBe(10);
    expect(next.notifications.sunnah.ashura).toBe(true);
    expect(next.notifications.sunnah.friday).toBe(false);
    expect(DEFAULT_SETTINGS.prayerAdjustments.maghrib).toBe(0);
    expect(DEFAULT_SETTINGS.notifications.sunnah.ashura).toBe(false);
  });

  it('normalises values', () => {
    const next = mergeSettings(DEFAULT_SETTINGS, {
      hijriOffset: -7,
      countryCode: 'pk',
      notifications: { prayerHeadsUpMin: -4, quietHours: { start: '25:00', end: '05:30' } },
    });
    expect(next.hijriOffset).toBe(-2);
    expect(next.countryCode).toBe('PK');
    expect(next.notifications.prayerHeadsUpMin).toBe(0);
    expect(next.notifications.quietHours).toEqual({ enabled: true, start: '22:30', end: '05:30' });
  });

  it('ignores undefined values in a patch', () => {
    expect(mergeSettings(DEFAULT_SETTINGS, { name: undefined }).name).toBe('');
  });

  it('fills missing and drops unknown stored keys', () => {
    const s = settingsFromStored({ name: 'Ali', bogus: 1, notifications: { checkIns: false } });
    expect(s.name).toBe('Ali');
    expect(s).not.toHaveProperty('bogus');
    expect(s.notifications.checkIns).toBe(false);
    expect(s.notifications.quietHours).toEqual(DEFAULT_SETTINGS.notifications.quietHours);
  });

  it('derives prayer settings and country defaults', () => {
    const s = mergeSettings(DEFAULT_SETTINGS, withCountryDefaults({ countryCode: 'PK' }));
    expect(prayerSettingsFrom(s)).toEqual({
      method: 'Karachi',
      asr: 'hanafi',
      highLatitudeRule: 'recommended',
      adjustments: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
    });
    expect(withCountryDefaults({ countryCode: 'PK', asrMethod: 'standard' }).asrMethod).toBe('standard');
    expect(withCountryDefaults({ name: 'x' })).toEqual({ name: 'x' });
  });

  it('validates clock times', () => {
    expect(isClockTime('06:05')).toBe(true);
    expect(isClockTime('6:05')).toBe(false);
    expect(isClockTime('24:00')).toBe(false);
  });
});

describe('parseBackup', () => {
  const valid = () => {
    const repo = createMemoryRepository();
    populate(repo);
    return JSON.parse(JSON.stringify(repo.exportAll('2026-12-02T00:00:00.000Z')));
  };

  it('accepts its own export unchanged', () => {
    const data = valid();
    expect(parseBackup(data)).toEqual(data);
  });

  it('keeps habit history, seasons and frozen capacity, and validates them', () => {
    const data = valid();
    data.habits[0].season = 'ramadan';
    data.habits[0].pastRules = [{ until: '2026-12-05', schedule: { type: 'daily' }, targetCount: 1, marblePerUnit: false }];
    data.habits[0].pauses = [{ from: '2026-12-07', to: '2026-12-10' }];
    data.jars[1].units = { '2026-12-01': { unit: 0.02, volume: 0.04 }, junk: { unit: 'x' } };
    const parsed = parseBackup(data);
    expect(parsed.habits[0]).toMatchObject({ season: 'ramadan', pastRules: data.habits[0].pastRules, pauses: data.habits[0].pauses });
    expect(parsed.jars[1].units).toEqual({ '2026-12-01': { unit: 0.02, volume: 0.04 } });
    const bad = valid();
    bad.habits[0].pauses = [{ from: '2026-12-10', to: '2026-12-07' }];
    expect(() => parseBackup(bad)).toThrow('habits[0].pauses[0].to');
  });

  it('treats sealed jars in a version 1 backup as already shown', () => {
    const data = { ...valid(), version: 1 };
    const sealed = parseBackup(data).jars.find((j) => j.sealedAt)!;
    expect(sealed.sealSeenAt).toBe(sealed.sealedAt);
    const current = parseBackup(valid()).jars.find((j) => j.sealedAt)!;
    expect(current.sealSeenAt).toBeUndefined();
  });

  it('keeps the prayer on salah logs, validates it, and reads older backups without one', () => {
    const data = valid();
    expect(data.version).toBe(3);
    const tagged = data.logs.find((l: { id: string }) => l.id === 'l3');
    expect(tagged.prayer).toBe('asr');
    expect(parseBackup(data).logs.find((l) => l.id === 'l3')?.prayer).toBe('asr');
    expect(parseBackup(data).logs.find((l) => l.id === 'l1')).not.toHaveProperty('prayer');

    // A version 2 file has no prayer field at all: its logs count in order.
    const v2 = valid();
    v2.version = 2;
    for (const l of v2.logs) delete l.prayer;
    const parsed = parseBackup(v2);
    expect(parsed.version).toBe(3);
    expect(parsed.logs.every((l) => !('prayer' in l))).toBe(true);

    const nulls = valid();
    nulls.logs[0].prayer = null;
    expect(parseBackup(nulls).logs[0]).not.toHaveProperty('prayer');

    const bad = valid();
    bad.logs[0].prayer = 'sunrise';
    expect(() => parseBackup(bad)).toThrow('logs[0].prayer');
  });

  it('rejects files that are not backups or are from a newer app', () => {
    expect(() => parseBackup(null)).toThrow(BackupError);
    expect(() => parseBackup({ format: 'other' })).toThrow(/not a Mizan backup/);
    expect(() => parseBackup({ ...valid(), version: 99 })).toThrow(/newer version/);
  });

  it('points at the bad field', () => {
    const data = valid();
    data.habits[1].kind = 'neutral';
    expect(() => parseBackup(data)).toThrow('habits[1].kind');
    const d2 = valid();
    d2.logs[0].localDate = '1 Dec';
    expect(() => parseBackup(d2)).toThrow('logs[0].localDate');
  });

  it('rejects logs for habits that are not in the file and duplicate habits', () => {
    const data = valid();
    data.logs[0].habitId = 'ghost';
    expect(() => parseBackup(data)).toThrow(/not in the backup/);
    const d2 = valid();
    d2.habits.push(d2.habits[0]);
    expect(() => parseBackup(d2)).toThrow(/duplicate/);
  });

  it('fills optional fields and drops positions for missing jars', () => {
    const data = valid();
    delete data.habits[0].reminders;
    delete data.habits[0].niyyah;
    delete data.excusedPeriods;
    data.marblePositions.push({ jarKey: 'gone', marbleId: 'm', x: 0, y: 0 });
    const parsed = parseBackup(data);
    expect(parsed.habits[0].reminders).toEqual([]);
    expect(parsed.habits[0].niyyah).toBe('');
    expect(parsed.excusedPeriods).toEqual([]);
    expect(parsed.marblePositions.map((p) => p.jarKey)).toEqual(['2026-11']);
  });
});
