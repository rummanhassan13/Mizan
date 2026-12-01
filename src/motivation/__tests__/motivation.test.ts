import { COPY } from '../copy';
import {
  crossedMilestone,
  dayOfPeriod,
  fillPhrase,
  firstLine,
  jarLine,
  mercyLine,
  milestoneLine,
  openingLine,
  resistedRun,
  seasonLine,
  streakLine,
} from '../lines';
import { hashString, pickSeeded } from '../seed';
import type { MotivationLine } from '../types';
import { numberWord, ordinal, softenName, streakSpan } from '../words';

const NO_RAMADAN = { daysUntil: 120, inRamadan: false, dayOfRamadan: null };
const PLAIN_HIJRI = { year: 1448, month: 6, day: 5 };

describe('helpers', () => {
  test('ordinals', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 30].map(ordinal)).toEqual([
      '1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '30th',
    ]);
  });

  test('number words and streak spans', () => {
    expect(numberWord(3, 'en')).toBe('three');
    expect(numberWord(3, 'ur')).toBe('تین');
    expect(numberWord(40, 'en')).toBe('40');
    expect(streakSpan(7, 'en')).toBe('Seven days');
    expect(streakSpan(14, 'en')).toBe('Two weeks');
    expect(streakSpan(28, 'ur')).toBe('چار ہفتے');
    expect(streakSpan(35, 'en')).toBe('35 days');
  });

  test('softenName lowers common leading words only', () => {
    expect(softenName('Morning adhkar', 'en')).toBe('morning adhkar');
    expect(softenName('Quran', 'en')).toBe('Quran');
    expect(softenName('صبح کے اذکار', 'ur')).toBe('صبح کے اذکار');
  });

  test('seeded picks are deterministic and vary', () => {
    expect(hashString('abc')).toBe(hashString('abc'));
    const items = ['a', 'b', 'c', 'd'];
    const a = pickSeeded(items, '2026-12-01', 'x');
    expect(pickSeeded(items, '2026-12-01', 'x')).toEqual(a);
    const seen = new Set(
      Array.from({ length: 30 }, (_, i) => pickSeeded(items, `2026-12-${String(i + 1).padStart(2, '0')}`, 'x').item),
    );
    expect(seen.size).toBeGreaterThan(1);
  });

  test('fill phrases', () => {
    expect(fillPhrase(0.1, 'en')).toBeNull();
    expect(fillPhrase(0.26, 'en')).toBe('A quarter');
    expect(fillPhrase(0.52, 'en')).toBe('Half');
    expect(fillPhrase(0.52, 'ur')).toBe('آدھا');
    expect(fillPhrase(0.95, 'en')).toBe('Nearly');
  });
});

describe('jarLine', () => {
  const base = { language: 'en' as const, date: '2026-12-12', daysInPeriod: 31 };

  test('ahead of pace celebrates with the day ("Half full and it’s only the 12th.")', () => {
    const l = jarLine({ ...base, fill: 0.5, dayOfPeriod: 12, marbleCount: 60 });
    expect(l.kind).toBe('jar');
    expect(l.key.startsWith('jar.ahead')).toBe(true);
    expect(l.text).toMatch(/^Half full/);
    expect(l.text).toContain('12th');
  });

  test('the plan’s example appears for some date', () => {
    const texts = new Set(
      Array.from({ length: 31 }, (_, i) =>
        jarLine({ ...base, date: `2026-12-${String(i + 1).padStart(2, '0')}`, fill: 0.5, dayOfPeriod: 12, marbleCount: 60 }).text,
      ),
    );
    expect(texts).toContain('Half full and it’s only the 12th.');
  });

  test('behind pace never scolds', () => {
    const l = jarLine({ ...base, fill: 0.1, dayOfPeriod: 25, marbleCount: 9 });
    expect(l.key.startsWith('jar.growing')).toBe(true);
  });

  test('empty jar early vs later', () => {
    expect(jarLine({ ...base, fill: 0, dayOfPeriod: 1, marbleCount: 0 }).key).toMatch(/^jar\.empty\.start/);
    expect(jarLine({ ...base, fill: 0, dayOfPeriod: 15, marbleCount: 0 }).key).toMatch(/^jar\.empty\.later/);
  });

  test('full jar, mid-month and last day', () => {
    expect(jarLine({ ...base, fill: 1.02, dayOfPeriod: 29, marbleCount: 200 }).key).toMatch(/^jar\.full#/);
    expect(jarLine({ ...base, fill: 1, dayOfPeriod: 31, marbleCount: 200 }).key).toMatch(/^jar\.fullEnd/);
  });

  test('a few marbles ahead of pace, below a quarter', () => {
    const l = jarLine({ ...base, fill: 0.2, dayOfPeriod: 3, marbleCount: 12 });
    expect(l.key).toMatch(/^jar\.fewAhead/);
    expect(l.text).toContain('3rd');
  });

  test('Urdu uses Urdu script and the plain day number', () => {
    const l = jarLine({ ...base, language: 'ur', fill: 0.5, dayOfPeriod: 12, marbleCount: 60 });
    expect(l.text).toMatch(/[؀-ۿ]/);
    expect(l.text).toContain('12');
    expect(l.text).toContain('آدھا');
  });

  test('same inputs give the same line', () => {
    const input = { ...base, fill: 0.4, dayOfPeriod: 14, marbleCount: 40 };
    expect(jarLine(input)).toEqual(jarLine(input));
  });
});

describe('streakLine', () => {
  test('good habit', () => {
    const l = streakLine({ language: 'en', date: '2026-12-07', habitName: 'Morning adhkar', kind: 'good', streak: 7 });
    expect(l.kind).toBe('streak');
    expect(l.text).toMatch(/^Seven days of morning adhkar/);
    expect(l.text.toLowerCase()).toContain('gold marble');
  });

  test('bad habit is framed as holding firm, not as doing it', () => {
    const l = streakLine({ language: 'en', date: '2026-12-14', habitName: 'Smoking', kind: 'bad', streak: 14 });
    expect(l.text).toMatch(/^Two weeks (free of|holding firm against) smoking/);
  });

  test('Urdu', () => {
    const l = streakLine({ language: 'ur', date: '2026-12-07', habitName: 'صبح کے اذکار', kind: 'good', streak: 7 });
    expect(l.text).toContain('سات دن');
    expect(l.text).toContain('صبح کے اذکار');
  });
});

describe('mercyLine and resistedRun', () => {
  test('three resisted in a row with haze: the glass is clearing', () => {
    const l = mercyLine({ language: 'en', date: '2026-12-03', event: 'resisted', resistedInARow: 3, haze: 2 });
    expect(l.text).toMatch(/^Three .*The glass is clearing\.$/);
  });

  test('a run on clear glass does not claim it is clearing', () => {
    const l = mercyLine({ language: 'en', date: '2026-12-03', event: 'resisted', resistedInARow: 4, haze: 0 });
    expect(l.text).not.toContain('clearing');
    expect(l.text).toMatch(/^Four/);
  });

  test('single resist, slip and tawbah', () => {
    expect(mercyLine({ language: 'en', date: '2026-12-03', event: 'resisted', resistedInARow: 1, haze: 0 }).key).toMatch(/^mercy\.resisted\.one/);
    expect(mercyLine({ language: 'en', date: '2026-12-03', event: 'slipped', haze: 1 }).key).toMatch(/^mercy\.slipped/);
    expect(mercyLine({ language: 'en', date: '2026-12-03', event: 'tawbah', haze: 0 }).key).toMatch(/^mercy\.tawbah\.clear/);
    expect(mercyLine({ language: 'ur', date: '2026-12-03', event: 'tawbah', haze: 2 }).key).toMatch(/^mercy\.tawbah\.hazy/);
  });

  test('resistedRun counts back to the latest slip and ignores undone logs', () => {
    const logs = [
      { type: 'resisted' as const, createdAt: '2026-12-01T08:00:00Z', undoneAt: null },
      { type: 'slipped' as const, createdAt: '2026-12-01T09:00:00Z', undoneAt: null },
      { type: 'resisted' as const, createdAt: '2026-12-01T10:00:00Z', undoneAt: null },
      { type: 'slipped' as const, createdAt: '2026-12-01T10:30:00Z', undoneAt: '2026-12-01T10:31:00Z' },
      { type: 'done' as const, createdAt: '2026-12-01T10:40:00Z', undoneAt: null },
      { type: 'resisted' as const, createdAt: '2026-12-01T11:00:00Z', undoneAt: null },
      { type: 'resisted' as const, createdAt: '2026-12-01T12:00:00Z', undoneAt: null },
    ];
    expect(resistedRun(logs)).toBe(3);
    expect(resistedRun([])).toBe(0);
  });
});

describe('milestones', () => {
  test('crossedMilestone', () => {
    expect(crossedMilestone(0.2, 0.26)).toBe(0.25);
    expect(crossedMilestone(0.49, 0.5)).toBe(0.5);
    expect(crossedMilestone(0.2, 0.6)).toBe(0.5);
    expect(crossedMilestone(0.98, 1.01)).toBe(1);
    expect(crossedMilestone(0.3, 0.4)).toBeNull();
    expect(crossedMilestone(0.6, 0.5)).toBeNull();
  });

  test('milestoneLine', () => {
    expect(milestoneLine({ language: 'en', date: '2026-12-10', previousFill: 0.45, fill: 0.51 })?.key).toMatch(/^milestone\.half/);
    expect(milestoneLine({ language: 'en', date: '2026-12-10', previousFill: 0.4, fill: 0.45 })).toBeNull();
  });
});

describe('seasonLine', () => {
  const ctx = { language: 'en' as const, date: '2026-12-02' }; // a Wednesday

  test('ordinary day has no season line', () => {
    expect(seasonLine({ ...ctx, hijri: PLAIN_HIJRI, ramadan: NO_RAMADAN })).toBeNull();
  });

  test('Ramadan countdown says expected', () => {
    const l = seasonLine({ ...ctx, hijri: { year: 1448, month: 8, day: 19 }, ramadan: { daysUntil: 10, inRamadan: false, dayOfRamadan: null } });
    expect(l?.key).toMatch(/^season\.ramadanCountdown/);
    expect(l?.text).toContain('10 days');
    expect(l?.text).toContain('expected');
  });

  test('Ramadan countdown, tomorrow', () => {
    const l = seasonLine({ ...ctx, hijri: { year: 1448, month: 8, day: 29 }, ramadan: { daysUntil: 1, inRamadan: false, dayOfRamadan: null } });
    expect(l?.text).toContain('moon sighting');
  });

  test('in Ramadan, and the last ten nights', () => {
    expect(seasonLine({ ...ctx, hijri: { year: 1448, month: 9, day: 5 }, ramadan: { daysUntil: 0, inRamadan: true, dayOfRamadan: 5 } })?.text).toContain('5');
    expect(seasonLine({ ...ctx, hijri: { year: 1448, month: 9, day: 22 }, ramadan: { daysUntil: 0, inRamadan: true, dayOfRamadan: 22 } })?.key).toMatch(/^season\.lastTen/);
  });

  test('Arafah, Eid and Ashura', () => {
    expect(seasonLine({ ...ctx, hijri: { year: 1448, month: 12, day: 9 }, ramadan: NO_RAMADAN })?.key).toMatch(/^season\.arafah/);
    expect(seasonLine({ ...ctx, hijri: { year: 1448, month: 12, day: 10 }, ramadan: NO_RAMADAN })?.key).toMatch(/^season\.eidAdha/);
    expect(seasonLine({ ...ctx, hijri: { year: 1448, month: 12, day: 3 }, ramadan: NO_RAMADAN })?.key).toMatch(/^season\.dhulHijjah/);
    expect(seasonLine({ ...ctx, hijri: { year: 1448, month: 10, day: 1 }, ramadan: NO_RAMADAN })?.key).toMatch(/^season\.eidFitr/);
    expect(seasonLine({ ...ctx, hijri: { year: 1448, month: 1, day: 10 }, ramadan: NO_RAMADAN })?.key).toMatch(/^season\.ashura#/);
    expect(seasonLine({ ...ctx, hijri: { year: 1448, month: 1, day: 9 }, ramadan: NO_RAMADAN })?.key).toMatch(/^season\.ashuraEve/);
  });

  test('white days name the Hijri month', () => {
    const l = seasonLine({ ...ctx, hijri: { year: 1448, month: 7, day: 14 }, ramadan: NO_RAMADAN });
    expect(l?.text).toContain('Rajab');
    const u = seasonLine({ ...ctx, language: 'ur', hijri: { year: 1448, month: 7, day: 14 }, ramadan: NO_RAMADAN });
    expect(u?.text).toContain('رجب');
  });

  test('Friday', () => {
    expect(seasonLine({ language: 'en', date: '2026-12-04', hijri: PLAIN_HIJRI, ramadan: NO_RAMADAN })?.key).toMatch(/^season\.friday/);
  });

  test('openingLine prefers the season line, else the jar line', () => {
    const jar = { language: 'en' as const, date: '2026-12-02', fill: 0.5, dayOfPeriod: 12, daysInPeriod: 31, marbleCount: 50 };
    expect(openingLine({ ...jar, season: { hijri: PLAIN_HIJRI, ramadan: NO_RAMADAN } }).kind).toBe('jar');
    expect(openingLine({ ...jar, season: { hijri: { year: 1448, month: 12, day: 9 }, ramadan: NO_RAMADAN } }).kind).toBe('season');
    expect(openingLine(jar).kind).toBe('jar');
  });

  test('firstLine and dayOfPeriod', () => {
    const a: MotivationLine = { kind: 'jar', key: 'a', text: 'A' };
    expect(firstLine(null, undefined, a)).toBe(a);
    expect(firstLine(null)).toBeNull();
    expect(dayOfPeriod(['2026-12-01', '2026-12-02', '2026-12-03'], '2026-12-02')).toBe(2);
    expect(dayOfPeriod(['2026-12-01', '2026-12-02'], '2026-12-09')).toBe(2);
  });
});

describe('tone rules across all copy', () => {
  const BANNED = /(accepted|hasanat|reward points|punish|hell|fire|sin\b|sinner|shame|failed|failure|guilt|lazy|disappoint|qabool|قبول|عذاب|جہنم|گناہگار|ناکام)/i;
  const all = (['en', 'ur'] as const).flatMap((lang) => Object.values(COPY[lang]).flat());

  test('no fear, punishment, scores or acceptance claims', () => {
    for (const text of all) expect(text).not.toMatch(BANNED);
  });

  test('every template is a single short line', () => {
    for (const text of all) {
      expect(text).not.toMatch(/\n/);
      expect(text.length).toBeLessThanOrEqual(110);
    }
  });

  test('English and Urdu have the same situations and variant placeholders', () => {
    const placeholders = (s: string) => (s.match(/\{\{\w+\}\}/g) ?? []).sort().join(',');
    for (const key of Object.keys(COPY.en) as (keyof typeof COPY.en)[]) {
      expect(COPY.ur[key].length).toBeGreaterThan(0);
      const en = new Set(COPY.en[key].map(placeholders));
      for (const u of COPY.ur[key]) expect(en.has(placeholders(u)) || placeholders(u) === '').toBe(true);
    }
  });

  test('generated lines have no unfilled placeholders', () => {
    const lines = [
      jarLine({ language: 'ur', date: '2026-12-05', fill: 0.3, dayOfPeriod: 5, daysInPeriod: 30, marbleCount: 20 }),
      streakLine({ language: 'ur', date: '2026-12-05', habitName: 'غیبت', kind: 'bad', streak: 21 }),
      mercyLine({ language: 'ur', date: '2026-12-05', event: 'resisted', resistedInARow: 5, haze: 1 }),
    ];
    for (const l of lines) expect(l.text).not.toMatch(/\{\{/);
  });
});
