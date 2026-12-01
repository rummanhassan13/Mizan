import { BackupCryptoError } from '../../../security/backupCrypto';
import { confirmWordMatches, contentReviewSummary, versionLabel } from '../about';
import { backupProblem } from '../backupErrors';
import { cleanReason, endsToday, excusedStatus, isOpen, periodDates, periodLength, resumableToday, splitExcused, type ExcusedLike } from '../excused';
import { methodSuggestion, placeSummary } from '../location';
import { anyReminderOn, quietHoursEmpty, sunnahOnCount, SUNNAH_KEYS } from '../notifications';
import { hijriPreview, OFFSET_RANGE, offsetPreviews, signOf } from '../offset';
import { adjustedPrayers, adjustmentParts, HEADS_UP_OPTIONS, LOCK_TIMEOUTS, nearestOption, timeoutMinutes } from '../options';
import { DEFAULT_SETTINGS } from '../../../db/settings';

describe('Hijri offset preview', () => {
  test('signs read naturally', () => {
    expect([-2, -1, 0, 1, 2].map(signOf)).toEqual(['−', '−', '', '+', '+']);
  });

  test('each step moves the shown date by one day', () => {
    const today = '2026-12-01';
    const previews = offsetPreviews(today, 'en');
    expect(previews.map((p) => p.offset)).toEqual([-2, -1, 0, 1, 2]);
    expect(new Set(previews.map((p) => p.date)).size).toBe(5);
    expect(hijriPreview(today, 0, 'en')).toBe(previews[2].date);
    expect(hijriPreview(today, 0, 'en')).toMatch(/1448$/);
  });

  test('out-of-range offsets are clamped, and Urdu month names are used', () => {
    expect(hijriPreview('2026-12-01', 9, 'en')).toBe(hijriPreview('2026-12-01', OFFSET_RANGE.max, 'en'));
    expect(hijriPreview('2026-12-01', 0, 'ur')).not.toBe(hijriPreview('2026-12-01', 0, 'en'));
  });
});

describe('options', () => {
  test('adjustment parts feed "+3 min" / "−2 min"', () => {
    expect(adjustmentParts(3)).toEqual({ sign: '+', minutes: 3 });
    expect(adjustmentParts(-2)).toEqual({ sign: '−', minutes: 2 });
    expect(adjustmentParts(0)).toEqual({ sign: '', minutes: 0 });
  });

  test('lists adjusted prayers', () => {
    expect(adjustedPrayers({ fajr: 0, dhuhr: 2, asr: 0, maghrib: -1, isha: 0 })).toEqual(['dhuhr', 'maghrib']);
  });

  test('nearest option and timeouts', () => {
    expect(nearestOption(7, HEADS_UP_OPTIONS)).toBe(5);
    expect(nearestOption(100, HEADS_UP_OPTIONS)).toBe(30);
    expect(LOCK_TIMEOUTS.map(timeoutMinutes)).toEqual([0, 1, 5, 15]);
  });
});

describe('excused days', () => {
  const p = (id: string, start: string, end: string | null, scope: ExcusedLike['scope'] = 'all'): ExcusedLike => ({ id, start, end, scope });

  test('splits open, ending today and past, newest first', () => {
    const periods = [
      p('a', '2026-10-01', '2026-10-07'),
      p('b', '2026-11-28', null),
      p('c', '2026-11-01', '2026-11-05'),
      p('d', '2026-11-30', '2026-12-03'),
      p('e', '2026-11-20', '2026-12-01'),
    ];
    const { open, endingToday, past } = splitExcused(periods, '2026-12-01');
    expect(open.map((x) => x.id)).toEqual(['d', 'b']);
    expect(endingToday.map((x) => x.id)).toEqual(['e']);
    expect(past.map((x) => x.id)).toEqual(['c', 'a']);
  });

  test('a period ended today is no longer ongoing, but today stays excused', () => {
    const ended = p('e', '2026-11-01', '2026-12-01');
    expect(isOpen(ended, '2026-12-01')).toBe(false);
    expect(endsToday(ended, '2026-12-01')).toBe(true);
    expect(isOpen(ended, '2026-11-30')).toBe(true);
    expect(isOpen(p('f', '2026-11-01', null), '2026-12-01')).toBe(true);
  });

  test('status for the Settings row', () => {
    expect(excusedStatus([], '2026-12-01')).toBe('off');
    expect(excusedStatus([p('a', '2026-11-28', null)], '2026-12-01')).toBe('on');
    expect(excusedStatus([p('a', '2026-11-28', '2026-12-01')], '2026-12-01')).toBe('endsToday');
    expect(excusedStatus([p('a', '2026-11-28', '2026-11-30')], '2026-12-01')).toBe('off');
    // A running period wins over one that ends today.
    expect(excusedStatus([p('a', '2026-11-28', '2026-12-01', 'all'), p('b', '2026-12-01', null, 'salah_fasting')], '2026-12-01')).toBe('on');
  });

  test('starting again the same day resumes a period of that scope ended today', () => {
    const periods = [p('a', '2026-11-28', '2026-12-01', 'all'), p('b', '2026-11-01', '2026-11-05', 'salah_fasting')];
    expect(resumableToday(periods, 'all', '2026-12-01')?.id).toBe('a');
    expect(resumableToday(periods, 'salah_fasting', '2026-12-01')).toBeNull();
    expect(resumableToday(periods, 'all', '2026-12-02')).toBeNull();
  });

  test('length counts days inclusively up to today', () => {
    expect(periodLength(p('a', '2026-11-28', null), '2026-12-01')).toBe(4);
    expect(periodLength(p('a', '2026-10-01', '2026-10-07'), '2026-12-01')).toBe(7);
    expect(periodLength(p('a', '2026-12-01', null), '2026-12-01')).toBe(1);
  });

  test('dates read in the UI language', () => {
    expect(periodDates(p('a', '2026-12-01', null), 'en')).toEqual({ start: '1 December 2026', end: null });
    expect(periodDates(p('a', '2026-12-01', '2026-12-05'), 'en').end).toBe('5 December 2026');
  });

  test('reasons are trimmed, capped and never stored blank', () => {
    expect(cleanReason('   ')).toBeNull();
    expect(cleanReason('  travel ')).toBe('travel');
    expect(cleanReason('x'.repeat(500))).toHaveLength(120);
  });
});

describe('location', () => {
  test('summarises the place', () => {
    expect(placeSummary({ lat: 24.86, lng: 67.01, city: 'Karachi', countryCode: 'PK' }, 'en')).toBe('Karachi, Pakistan');
    expect(placeSummary({ lat: 51.5, lng: -0.12, city: null, countryCode: null }, 'en')).toBe('51.50, -0.12');
    expect(placeSummary({ lat: null, lng: null, city: null, countryCode: null }, 'en')).toBeNull();
  });

  test('suggests the usual method only when the country changes and it differs', () => {
    const mwl = { calcMethod: 'MuslimWorldLeague' as const, asrMethod: 'standard' as const, highLatRule: 'recommended' as const };
    expect(methodSuggestion(mwl, 'GB', 'PK')).toMatchObject({ method: 'Karachi', asr: 'hanafi' });
    expect(methodSuggestion(mwl, 'PK', 'pk')).toBeNull();
    expect(methodSuggestion(mwl, 'GB', null)).toBeNull();
    expect(methodSuggestion({ ...mwl, calcMethod: 'Karachi', asrMethod: 'hanafi' }, 'GB', 'PK')).toBeNull();
  });
});

describe('notifications form', () => {
  const prefs = DEFAULT_SETTINGS.notifications;
  test('detects whether any reminder is on', () => {
    const off = { ...prefs, prayerReminders: false, prayerHeadsUpMin: 0, checkIns: false, habitReminders: false, ramadanCountdown: false, sunnah: { ...prefs.sunnah } };
    for (const k of SUNNAH_KEYS) off.sunnah[k] = false;
    expect(anyReminderOn(off)).toBe(false);
    expect(anyReminderOn({ ...off, sunnah: { ...off.sunnah, friday: true } })).toBe(true);
    expect(sunnahOnCount({ ...off, sunnah: { ...off.sunnah, friday: true, ashura: true } })).toBe(2);
  });

  test('lists every Sunnah nudge in the settings shape', () => {
    expect([...SUNNAH_KEYS].sort()).toEqual(Object.keys(prefs.sunnah).sort());
  });

  test('flags quiet hours that silence nothing', () => {
    expect(quietHoursEmpty({ enabled: true, start: '22:00', end: '22:00' })).toBe(true);
    expect(quietHoursEmpty({ enabled: true, start: '22:30', end: '06:00' })).toBe(false);
  });
});

describe('about and delete', () => {
  test('summarises content review', () => {
    expect(contentReviewSummary([{ reviewStatus: 'approved' }, { reviewStatus: 'pending' }, { reviewStatus: 'rejected' }])).toEqual({
      total: 2,
      approved: 1,
      pending: 1,
      allReviewed: false,
    });
    expect(contentReviewSummary([{ reviewStatus: 'approved' }]).allReviewed).toBe(true);
    expect(contentReviewSummary([]).allReviewed).toBe(false);
  });

  test('version label falls back', () => {
    expect(versionLabel('1.0.0')).toBe('1.0.0');
    expect(versionLabel(undefined)).toBe('—');
  });

  test('typed confirmation must match the word', () => {
    expect(confirmWordMatches(' delete ', 'DELETE')).toBe(true);
    expect(confirmWordMatches('DELET', 'DELETE')).toBe(false);
    expect(confirmWordMatches('', '')).toBe(false);
  });
});

describe('backup problems', () => {
  test('maps every error to calm copy', () => {
    expect(backupProblem(new BackupCryptoError('wrong_passphrase_or_damaged'))).toBe('wrongPassphrase');
    expect(backupProblem(new BackupCryptoError('not_a_backup'))).toBe('invalidFile');
    expect(backupProblem(new BackupCryptoError('unsupported_version'))).toBe('newerVersion');
    expect(backupProblem(new BackupCryptoError('damaged'))).toBe('damaged');
    expect(backupProblem(new BackupCryptoError('unreadable'))).toBe('unreadable');
    expect(backupProblem(new BackupCryptoError('share_unavailable'))).toBe('shareUnavailable');
    expect(backupProblem(new BackupCryptoError('weak_passphrase'))).toBe('weakPassphrase');
    const storeError = Object.assign(new Error('bad'), { name: 'BackupError' });
    expect(backupProblem(storeError)).toBe('invalidData');
    expect(backupProblem('?')).toBe('unknown');
  });
});
