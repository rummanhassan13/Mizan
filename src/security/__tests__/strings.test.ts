import { formatWait, LOCK_STRING_TABLES, lockString, pinFailureMessage } from '../strings';

describe('lock strings', () => {
  test('every key has English and Urdu text with the same placeholders', () => {
    const vars = (s: string) => (s.match(/\{\{\w+\}\}/g) ?? []).sort().join(',');
    for (const key of Object.keys(LOCK_STRING_TABLES.en) as (keyof typeof LOCK_STRING_TABLES.en)[]) {
      expect(LOCK_STRING_TABLES.ur[key].length).toBeGreaterThan(0);
      expect(vars(LOCK_STRING_TABLES.ur[key])).toBe(vars(LOCK_STRING_TABLES.en[key]));
    }
  });

  test('wait formatting rounds up', () => {
    expect(formatWait(29_100, 'en')).toBe('30 s');
    expect(formatWait(61_000, 'en')).toBe('2 min');
    expect(formatWait(0, 'en')).toBe('1 s');
    expect(formatWait(300_000, 'ur')).toBe('5 منٹ');
  });

  test('failure messages stay gentle', () => {
    expect(pinFailureMessage('en', { reason: 'wrong', retryInMs: 0, attemptsLeft: 3 })).toBe(lockString('en', 'attemptsLeft', { count: 3 }));
    expect(pinFailureMessage('en', { reason: 'wrong', retryInMs: 0, attemptsLeft: 1 })).toBe(lockString('en', 'lastAttempt'));
    expect(pinFailureMessage('en', { reason: 'locked_out', retryInMs: 30_000, attemptsLeft: 0 })).toContain('30 s');
    expect(pinFailureMessage('en', { reason: 'not_set', retryInMs: 0, attemptsLeft: 0 })).toBeNull();
  });
});
