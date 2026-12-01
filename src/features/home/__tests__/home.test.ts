import type { RamadanCountdown } from '../../../calendar/hijri';
import { ramadanCountdown } from '../../../calendar/hijri';
import type { ContentItem } from '../../../content/types';
import {
  afterSlipVisible,
  canMarkIntended,
  chipSheetOptions,
  longPressAction,
  tawbahHref,
  tawbahTarget,
  type ChipLike,
} from '../chipActions';
import { dailyShareContent, itemTypeKey, userCategories } from '../daily';
import { isFriday, nextTickDelay, ramadanChip, RAMADAN_CHIP_WINDOW_DAYS } from '../header';
import { emitHomeEvent, onHomeEvent, resetHomeEvents } from '../homeEvents';
import { homeLayout } from '../layout';
import { homeOpeningLine, lineForEvent, pickHomeLine } from '../lines';
import { samePositions, toPositionMap, toStoredPositions } from '../positions';
import { IDLE, initialSealState, latestSealed, reviewHref, sealReducer, showsCurrentJar, type SealedJarRef } from '../seal';
import { HOME_STRINGS, homeString } from '../strings';
import { logIdParam, TAWBAH_STEPS, tawbahStatus } from '../tawbah';

const rc = (p: Partial<RamadanCountdown>): RamadanCountdown => ({
  start: '2027-02-08',
  daysUntil: 50,
  inRamadan: false,
  dayOfRamadan: null,
  prominent: false,
  nudge: null,
  ...p,
});

describe('ramadanChip', () => {
  test('hidden far from Ramadan', () => {
    expect(ramadanChip({ countdown: rc({ daysUntil: 200 }), confirmed: false, dismissedToday: false })).toEqual({ kind: 'hidden' });
  });

  test('quiet countdown inside the window, always "expected"', () => {
    const chip = ramadanChip({ countdown: rc({ daysUntil: RAMADAN_CHIP_WINDOW_DAYS }), confirmed: false, dismissedToday: false });
    expect(chip).toEqual({ kind: 'countdown', days: RAMADAN_CHIP_WINDOW_DAYS, prominent: false, expected: true });
  });

  test('prominent from 1 Sha\'ban', () => {
    const chip = ramadanChip({ countdown: rc({ daysUntil: 25, prominent: true }), confirmed: false, dismissedToday: false });
    expect(chip).toMatchObject({ kind: 'countdown', prominent: true });
  });

  test('calculated first day offers confirmation', () => {
    const chip = ramadanChip({ countdown: rc({ inRamadan: true, dayOfRamadan: 1, daysUntil: 0, prominent: true }), confirmed: false, dismissedToday: false });
    expect(chip).toEqual({ kind: 'today', prominent: true, expected: true, offerConfirm: true });
  });

  test('day N, confirm offered on the first days only and not after "not here yet"', () => {
    const day2 = rc({ inRamadan: true, dayOfRamadan: 2, daysUntil: 0, prominent: true });
    expect(ramadanChip({ countdown: day2, confirmed: false, dismissedToday: false })).toEqual({
      kind: 'day', day: 2, prominent: true, expected: true, offerConfirm: true,
    });
    expect(ramadanChip({ countdown: day2, confirmed: false, dismissedToday: true })).toMatchObject({ offerConfirm: false });
    const day10 = rc({ inRamadan: true, dayOfRamadan: 10, daysUntil: 0, prominent: true });
    expect(ramadanChip({ countdown: day10, confirmed: false, dismissedToday: false })).toMatchObject({ kind: 'day', offerConfirm: false, expected: true });
  });

  test('after confirming: "Day N", no longer "expected", no prompt', () => {
    const day1 = rc({ inRamadan: true, dayOfRamadan: 1, daysUntil: 0, prominent: true });
    expect(ramadanChip({ countdown: day1, confirmed: true, dismissedToday: false })).toEqual({
      kind: 'day', day: 1, prominent: true, expected: false, offerConfirm: false,
    });
  });

  test('works with the real calendar for today (1 Dec 2026)', () => {
    const chip = ramadanChip({ countdown: ramadanCountdown('2026-12-01', 0), confirmed: false, dismissedToday: false });
    expect(chip.kind).toBe('countdown');
  });
});

describe('nextTickDelay', () => {
  test('ticks every second in the last minute', () => {
    expect(nextTickDelay(45_000)).toBe(1000);
    expect(nextTickDelay(45_500)).toBe(500);
  });
  test('waits for the next minute boundary otherwise', () => {
    expect(nextTickDelay(2 * 3600_000 + 14 * 60_000 + 30_000)).toBe(30_020);
    expect(nextTickDelay(5 * 60_000)).toBe(60_020);
  });
  test('never spins', () => {
    expect(nextTickDelay(0)).toBe(1000);
    expect(nextTickDelay(60_001)).toBeGreaterThanOrEqual(250);
    expect(nextTickDelay(10)).toBeGreaterThanOrEqual(250);
  });
});

test('isFriday', () => {
  expect(isFriday('2026-12-04')).toBe(true);
  expect(isFriday('2026-12-01')).toBe(false);
});

const chip = (p: Partial<ChipLike> & { kind?: 'good' | 'bad'; niyyah?: string | null } = {}): ChipLike => ({
  habit: { id: 'h1', kind: p.kind ?? 'good', niyyah: p.niyyah ?? null },
  met: false,
  intended: false,
  canUndo: false,
  units: 0,
  slipped: 0,
  unrepentedSlipLogIds: [],
  ...p,
});

describe('chip interactions', () => {
  test('long-press undoes when there is something to undo, otherwise opens the sheet', () => {
    expect(longPressAction(chip({ canUndo: true, met: true, units: 1 }))).toBe('undo');
    expect(longPressAction(chip())).toBe('sheet');
  });

  test('"I intended" only for good habits with nothing logged today', () => {
    expect(canMarkIntended(chip())).toBe(true);
    expect(canMarkIntended(chip({ kind: 'bad' }))).toBe(false);
    expect(canMarkIntended(chip({ intended: true }))).toBe(false);
    expect(canMarkIntended(chip({ units: 2 }))).toBe(false);
    expect(canMarkIntended(chip({ met: true, units: 1 }))).toBe(false);
  });

  test('sheet shows a trimmed niyyah or none', () => {
    expect(chipSheetOptions(chip({ niyyah: '  For Allah  ' }))).toEqual({ intended: true, niyyah: 'For Allah' });
    expect(chipSheetOptions(chip({ niyyah: '   ' })).niyyah).toBeNull();
  });

  test('tawbah opens the newest unrepented slip', () => {
    expect(tawbahTarget(chip({ unrepentedSlipLogIds: ['a', 'b'] }))).toBe('b');
    expect(tawbahTarget(chip())).toBeNull();
    expect(tawbahHref('log 1')).toBe('/tawbah/log%201');
  });

  test('after-slip card lasts until tawbah, undo, another day or another habit', () => {
    const a = { habitId: 'h1', logId: 'l1', date: '2026-12-01' };
    const c = chip({ kind: 'bad', unrepentedSlipLogIds: ['l1'] });
    expect(afterSlipVisible(a, c, '2026-12-01')).toBe(true);
    expect(afterSlipVisible(a, { ...c, unrepentedSlipLogIds: [] }, '2026-12-01')).toBe(false);
    expect(afterSlipVisible(a, c, '2026-12-02')).toBe(false);
    expect(afterSlipVisible({ ...a, habitId: 'h2' }, c, '2026-12-01')).toBe(false);
    expect(afterSlipVisible(null, c, '2026-12-01')).toBe(false);
  });
});

describe('seal sequence', () => {
  const rajab: SealedJarRef = { periodKey: '1448-07', periodType: 'hijri', label: 'Rajab 1448' };
  const jumada: SealedJarRef = { periodKey: '1448-06', periodType: 'hijri', label: 'Jumada al-Akhirah 1448' };

  test('idle without sealed jars', () => {
    expect(initialSealState([])).toEqual(IDLE);
    expect(showsCurrentJar(IDLE)).toBe(true);
  });

  test('seal, slide, invite, dismiss', () => {
    let s = initialSealState([jumada, rajab]);
    expect(s).toEqual({ phase: 'sealing', jar: rajab });
    expect(showsCurrentJar(s)).toBe(false);
    s = sealReducer(s, { type: 'slid' });
    expect(s.phase).toBe('sealing');
    s = sealReducer(s, { type: 'sealed' });
    expect(s.phase).toBe('sliding');
    expect(sealReducer(s, { type: 'detected', jars: [jumada] })).toBe(s);
    s = sealReducer(s, { type: 'slid' });
    expect(s).toEqual({ phase: 'invite', jar: rajab });
    expect(showsCurrentJar(s)).toBe(true);
    expect(sealReducer(s, { type: 'detected', jars: [rajab] })).toBe(s);
    expect(sealReducer(s, { type: 'dismiss' })).toEqual(IDLE);
  });

  test('a jar withdrawn mid-ceremony (Hijri offset change) cancels it', () => {
    const sealing = initialSealState([rajab]);
    expect(sealReducer(sealing, { type: 'withdrawn', jars: [rajab] })).toBe(sealing);
    expect(sealReducer(sealing, { type: 'withdrawn', jars: [] })).toEqual(IDLE);
    const sliding = sealReducer(sealing, { type: 'sealed' });
    expect(sealReducer(sliding, { type: 'withdrawn', jars: [jumada] })).toEqual(IDLE);
    // Same key in the other calendar is a different jar.
    expect(sealReducer(sliding, { type: 'withdrawn', jars: [{ ...rajab, periodType: 'gregorian' }] })).toEqual(IDLE);
    // The invite stays: acknowledging empties the list on purpose.
    const invite = sealReducer(sliding, { type: 'slid' });
    expect(sealReducer(invite, { type: 'withdrawn', jars: [] })).toBe(invite);
    expect(sealReducer(IDLE, { type: 'withdrawn', jars: [] })).toBe(IDLE);
  });

  test('latest sealed jar is animated', () => {
    expect(latestSealed([rajab, jumada])).toBe(rajab);
    expect(latestSealed([])).toBeNull();
    expect(reviewHref('2026-11')).toBe('/review/2026-11');
  });
});

describe('positions', () => {
  test('round-trip between store rows and the jar map', () => {
    const rows = [
      { marbleId: 'b', x: 10, y: 20, angle: 0.5 },
      { marbleId: 'a', x: Number.NaN, y: 1, angle: 0 },
    ];
    const map = toPositionMap(rows);
    expect(map).toEqual({ b: { x: 10, y: 20 } });
    expect(toStoredPositions({ ...map, c: { x: 1, y: 2 } }, rows)).toEqual([
      { marbleId: 'b', x: 10, y: 20, angle: 0.5 },
      { marbleId: 'c', x: 1, y: 2, angle: 0 },
    ]);
  });
  test('samePositions', () => {
    expect(samePositions({ a: { x: 1, y: 2 } }, { a: { x: 1, y: 2 } })).toBe(true);
    expect(samePositions({ a: { x: 1, y: 2 } }, { a: { x: 1, y: 3 } })).toBe(false);
    expect(samePositions({ a: { x: 1, y: 2 } }, {})).toBe(false);
  });
});

describe('tawbah sheet', () => {
  const slip = { id: 'l1', type: 'slipped' as const, undoneAt: null, repentedAt: null };
  test('status', () => {
    expect(tawbahStatus(slip)).toBe('open');
    expect(tawbahStatus({ ...slip, repentedAt: '2026-12-01T10:00:00Z' })).toBe('repented');
    expect(tawbahStatus({ ...slip, undoneAt: '2026-12-01T10:00:00Z' })).toBe('missing');
    expect(tawbahStatus({ ...slip, type: 'resisted' })).toBe('missing');
    expect(tawbahStatus(null)).toBe('missing');
  });
  test('route param', () => {
    expect(logIdParam('abc')).toBe('abc');
    expect(logIdParam(['x', 'y'])).toBe('x');
    expect(logIdParam(undefined)).toBeNull();
    expect(logIdParam('a%20b')).toBe('a b');
    expect(logIdParam('%E0%A4%A')).toBe('%E0%A4%A');
  });
  test('the four steps in order', () => {
    expect(TAWBAH_STEPS).toEqual(['stop', 'regret', 'resolve', 'restore']);
  });
});

describe('daily card', () => {
  const item: ContentItem = {
    id: 'quran-39-53',
    type: 'ayah',
    arabic: 'ARABIC',
    english: 'ENGLISH',
    urdu: 'URDU',
    source: 'Quran',
    reference: '39:53',
    citation: 'Quran 39:53 (Az-Zumar)',
    grading: null,
    arabicSource: 'test',
    translator: { english: 'Translator EN', urdu: 'Translator UR' },
    licence: 'test',
    sourceUrl: 'https://example.org',
    tags: ['mercy'],
    textHash: 'x',
    reviewStatus: 'approved',
    reviewedBy: null,
    reviewedAt: null,
  };

  test('share carries only the pack text and its reference', () => {
    const en = dailyShareContent(item, 'en');
    expect(en.message).toContain('ENGLISH');
    expect(en.message).toContain('Quran 39:53');
    expect(en.message).toContain('Translator EN');
    expect(en.title).toBe('Quran 39:53 (Az-Zumar)');
    const ur = dailyShareContent(item, 'ur');
    expect(ur.message).toContain('URDU');
    expect(ur.message).not.toContain('ENGLISH');
  });

  test('categories of active habits, fixed order', () => {
    expect(
      userCategories([
        { categoryKey: 'ilm' },
        { categoryKey: 'huquq_allah' },
        { categoryKey: 'body', archivedOn: '2026-11-01' },
        { categoryKey: 'ilm' },
      ]),
    ).toEqual(['huquq_allah', 'ilm']);
  });

  test('type label key', () => {
    expect(itemTypeKey({ type: 'hadith' })).toBe('dailyCard.hadith');
    expect(itemTypeKey({ type: 'ayah' })).toBe('dailyCard.ayah');
    expect(itemTypeKey({ type: 'dua' })).toBe('dailyCard.dua');
  });
});

describe('motivation line', () => {
  const opening = homeOpeningLine({
    language: 'en',
    today: '2026-12-12',
    fill: 0.5,
    periodDays: Array.from({ length: 31 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`),
    marbleCount: 40,
    hijri: { year: 1448, month: 6, day: 2 },
    ramadan: { daysUntil: 58, inRamadan: false, dayOfRamadan: null },
  });

  test('opening line is one short line', () => {
    expect(opening.text.length).toBeGreaterThan(0);
    expect(opening.text).not.toContain('\n');
  });

  test('gold earns a streak line; a plain log keeps the current line', () => {
    const gold = lineForEvent({ type: 'done', goldEarned: true, habitName: 'Morning adhkar', streak: 7, previousFill: 0.1, fill: 0.12 }, 'en', '2026-12-12');
    expect(gold?.kind).toBe('streak');
    expect(lineForEvent({ type: 'done', goldEarned: false, habitName: 'x', streak: 1, previousFill: 0.1, fill: 0.12 }, 'en', '2026-12-12')).toBeNull();
    expect(lineForEvent({ type: 'done', goldEarned: false, habitName: 'x', streak: 1, previousFill: 0.49, fill: 0.51 }, 'en', '2026-12-12')?.kind).toBe('milestone');
    expect(lineForEvent({ type: 'intended' }, 'en', '2026-12-12')).toBeNull();
  });

  test('slips and tawbah get mercy lines', () => {
    expect(lineForEvent({ type: 'slipped', haze: 1 }, 'en', '2026-12-12')?.kind).toBe('mercy');
    expect(lineForEvent({ type: 'tawbah', haze: 0 }, 'ur', '2026-12-12')?.kind).toBe('mercy');
    const resisted = lineForEvent(
      {
        type: 'resisted',
        haze: 0,
        logs: [
          { type: 'resisted', createdAt: '2026-12-12T08:00:00Z', undoneAt: null },
          { type: 'resisted', createdAt: '2026-12-12T09:00:00Z', undoneAt: null },
          { type: 'resisted', createdAt: '2026-12-12T10:00:00Z', undoneAt: null },
        ],
      },
      'en',
      '2026-12-12',
    );
    expect(resisted?.kind).toBe('mercy');
  });

  test('a gold marble for resisting earns the bad-habit streak line', () => {
    const logs = [{ type: 'resisted' as const, createdAt: '2026-12-12T08:00:00Z', undoneAt: null }];
    const gold = lineForEvent({ type: 'resisted', haze: 0, logs, gold: { habitName: 'Smoking', streak: 7 } }, 'en', '2026-12-12');
    expect(gold?.kind).toBe('streak');
    expect(gold?.key).toMatch(/^streak\.bad/);
    const ur = lineForEvent({ type: 'resisted', haze: 0, logs, gold: { habitName: 'سگریٹ', streak: 14 } }, 'ur', '2026-12-12');
    expect(ur?.kind).toBe('streak');
    // Without gold, resisting keeps its mercy line.
    expect(lineForEvent({ type: 'resisted', haze: 0, logs, gold: null }, 'en', '2026-12-12')?.kind).toBe('mercy');
  });

  test('an event line lasts for its day only', () => {
    const ev = { date: '2026-12-12', line: { kind: 'mercy' as const, key: 'k', text: 'event' } };
    expect(pickHomeLine(ev, opening, '2026-12-12').text).toBe('event');
    expect(pickHomeLine(ev, opening, '2026-12-13')).toBe(opening);
    expect(pickHomeLine(null, opening, '2026-12-12')).toBe(opening);
  });
});

describe('home events', () => {
  afterEach(resetHomeEvents);
  test('queued until the jar listens, then delivered live', () => {
    emitHomeEvent({ type: 'tawbah', logId: 'a' });
    const seen: string[] = [];
    const off = onHomeEvent((e) => seen.push(e.logId));
    expect(seen).toEqual(['a']);
    emitHomeEvent({ type: 'tawbah', logId: 'b' });
    off();
    emitHomeEvent({ type: 'tawbah', logId: 'c' });
    expect(seen).toEqual(['a', 'b']);
  });
});

describe('layout', () => {
  test('jar fits the column and leaves room for chips', () => {
    expect(homeLayout(390, 844)).toEqual({ jarWidth: 358, jarHeight: 464 });
    const tall = homeLayout(390, 2000);
    expect(tall.jarHeight).toBe(Math.round(358 * (560 / 360)));
    expect(homeLayout(1024, 768).jarWidth).toBe(460);
  });
});

describe('strings', () => {
  test('English and Urdu have the same keys and placeholders', () => {
    const keys = Object.keys(HOME_STRINGS.en).sort();
    expect(Object.keys(HOME_STRINGS.ur).sort()).toEqual(keys);
    const ph = (s: string) => (s.match(/\{\{\w+\}\}/g) ?? []).sort();
    for (const k of keys as (keyof typeof HOME_STRINGS.en)[]) {
      expect(ph(HOME_STRINGS.ur[k])).toEqual(ph(HOME_STRINGS.en[k]));
    }
  });
  test('fills placeholders', () => {
    expect(homeString('sealedA11y', 'en', { label: 'Rajab 1448' })).toContain('Rajab 1448');
    expect(homeString('manageHabits', 'ur')).toBe(HOME_STRINGS.ur.manageHabits);
  });
  test('copy never threatens or counts reward', () => {
    const all = [...Object.values(HOME_STRINGS.en)].join(' ').toLowerCase();
    for (const word of ['punish', 'hell', 'sin ', 'hasanat', 'accepted', 'reward']) expect(all).not.toContain(word);
  });
});
