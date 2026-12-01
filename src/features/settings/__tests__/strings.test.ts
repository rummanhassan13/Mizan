import { SETTINGS_STRING_TABLES, settingsString } from '../strings';

describe('settings strings', () => {
  test('every key has Urdu text with the same placeholders', () => {
    const vars = (s: string) => (s.match(/\{\{\w+\}\}/g) ?? []).sort().join(',');
    for (const key of Object.keys(SETTINGS_STRING_TABLES.en) as (keyof typeof SETTINGS_STRING_TABLES.en)[]) {
      expect(SETTINGS_STRING_TABLES.ur[key].trim().length).toBeGreaterThan(0);
      expect(vars(SETTINGS_STRING_TABLES.ur[key])).toBe(vars(SETTINGS_STRING_TABLES.en[key]));
    }
  });

  test('fills placeholders and picks plural forms', () => {
    expect(settingsString('en', 'remindersOn', { count: 3 })).toBe('3 on');
    expect(settingsString('en', 'lockAfterMinutes', { count: 1 })).toBe('1 minute away');
    expect(settingsString('en', 'lockAfterMinutes', { count: 5 })).toBe('5 minutes away');
    expect(settingsString('ur', 'lockAfterMinutes', { count: 5 })).toContain('5');
  });

  test('no punishment or reward language in the copy', () => {
    const all = Object.values(SETTINGS_STRING_TABLES.en).join(' ');
    expect(all).not.toMatch(/\b(punish\w*|hell|sin(s|ful)?|hasanat|accepted)\b/i);
  });
});
