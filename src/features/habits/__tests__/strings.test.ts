import { fillTemplate, habitString, HABIT_STRING_TABLES } from '../strings';

test('every English key has an Urdu string', () => {
  const en = Object.keys(HABIT_STRING_TABLES.en).sort();
  const ur = Object.keys(HABIT_STRING_TABLES.ur).sort();
  expect(ur).toEqual(en);
  for (const k of ur) expect((HABIT_STRING_TABLES.ur as Record<string, string>)[k].length).toBeGreaterThan(0);
});

test('placeholders match between languages', () => {
  const vars = (s: string) => (s.match(/\{\{\s*\w+\s*\}\}/g) ?? []).sort();
  for (const [k, v] of Object.entries(HABIT_STRING_TABLES.en)) {
    expect([k, vars((HABIT_STRING_TABLES.ur as Record<string, string>)[k])]).toEqual([k, vars(v)]);
  }
});

test('fills placeholders', () => {
  expect(habitString('en', 'activeCount', { active: 5, cap: 12 })).toBe('5 of 12 active');
  expect(fillTemplate('{{a}} {{b}}', { a: 1 })).toBe('1 {{b}}');
});
