import { habitId, onboarded, type TestStore } from '../../../store/__tests__/helpers';
import { buildMonthReview } from '../../../store/selectors';
import { clearShelfJarCache, shelfJarMarbles } from '../jarCache';

jest.mock('../../../store/runtime', () => ({ initMizanStore: jest.fn(), getMizanStore: jest.fn() }));

let t: TestStore;
const state = () => t.store.getState();

beforeEach(() => {
  clearShelfJarCache();
  t = onboarded(['salah', 'water', 'backbiting']);
});

/** December filled a little, then the clock moves into January (December seals). */
function sealDecember() {
  state().logDone(habitId(t, 'water'), 8);
  state().logSlipped(habitId(t, 'backbiting'));
  t.setNow('2027-01-02');
  state().refreshToday();
}

describe('shelf jar marbles', () => {
  test('match the month review (frozen unit sizes included)', () => {
    sealDecember();
    const marbles = shelfJarMarbles('2026-12', 'gregorian', state());
    expect(marbles.length).toBeGreaterThan(0);
    expect(marbles.map((m) => m.id)).toEqual(buildMonthReview(state(), '2026-12').marbles.map((m) => m.id));
  });

  test('a sealed jar keeps the same array while today is logged and undone', () => {
    sealDecember();
    const before = shelfJarMarbles('2026-12', 'gregorian', state());
    state().logDone(habitId(t, 'water'), 1);
    state().logResisted(habitId(t, 'backbiting'));
    state().undoToday(habitId(t, 'water'));
    expect(shelfJarMarbles('2026-12', 'gregorian', state())).toBe(before);
  });

  test('tawbah on one of its slips rebuilds it, with the pearl', () => {
    sealDecember();
    const before = shelfJarMarbles('2026-12', 'gregorian', state());
    const slip = state().logs.find((l) => l.type === 'slipped');
    state().makeTawbah(slip!.id);
    const after = shelfJarMarbles('2026-12', 'gregorian', state());
    expect(after).not.toBe(before);
    expect(after.find((m) => m.logId === slip!.id)?.kind).toBe('tawbah');
  });

  test('the open jar follows today’s logs', () => {
    const before = shelfJarMarbles('2026-12', 'gregorian', state());
    state().logDone(habitId(t, 'water'), 8);
    const after = shelfJarMarbles('2026-12', 'gregorian', state());
    expect(after).not.toBe(before);
    expect(after.length).toBeGreaterThan(before.length);
    expect(shelfJarMarbles('2026-12', 'gregorian', state())).toBe(after);
  });

  test('habit, excused and setting changes rebuild', () => {
    sealDecember();
    const a = shelfJarMarbles('2026-12', 'gregorian', state());
    state().setSettings({ moonMarbles: !state().settings.moonMarbles });
    const b = shelfJarMarbles('2026-12', 'gregorian', state());
    expect(b).not.toBe(a);
    state().startExcused({ scope: 'all' });
    expect(shelfJarMarbles('2026-12', 'gregorian', state())).not.toBe(b);
  });

  test('an unreadable key gives an empty, stable result', () => {
    const a = shelfJarMarbles('nope', 'gregorian', state());
    expect(a).toEqual([]);
    expect(shelfJarMarbles('nope', 'gregorian', state())).toBe(a);
  });
});
