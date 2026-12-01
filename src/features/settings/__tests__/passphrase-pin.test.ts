import { exportFormIssue, passphraseStrength } from '../passphrase';
import { pinFlowReducer, pinToSave, startPinFlow, type PinFlowEvent, type PinFlowState } from '../pinFlow';

describe('passphrase strength', () => {
  test('under 8 characters is too short', () => {
    expect(passphraseStrength('abc123').level).toBe('too_short');
    expect(passphraseStrength('').score).toBe(0);
  });

  test('common words, repeats and sequences are weak', () => {
    expect(passphraseStrength('password1').level).toBe('weak');
    expect(passphraseStrength('Bismillah2026').level).toBe('weak');
    expect(passphraseStrength('aaaaaaaaaaaa').level).toBe('weak');
    expect(passphraseStrength('12345678').level).toBe('weak');
    expect(passphraseStrength('abcdefghij').level).toBe('weak');
  });

  test('mixed characters are fair; several words are strong', () => {
    expect(passphraseStrength('Tr4vel!ng').level).toBe('fair');
    expect(passphraseStrength('green lamp river stone').level).toBe('strong');
    expect(passphraseStrength('ہرا چراغ دریا پتھر').level).toBe('strong');
  });

  test('scores grow with strength', () => {
    const order = ['too_short', 'weak', 'fair', 'strong'];
    for (const p of ['short', 'password1', 'Tr4vel!ng', 'green lamp river stone']) {
      const s = passphraseStrength(p);
      expect(order.indexOf(s.level)).toBe(s.score);
    }
  });

  test('form issues', () => {
    expect(exportFormIssue('short', 'short')).toBe('too_short');
    expect(exportFormIssue('long enough', 'long enougH')).toBe('mismatch');
    expect(exportFormIssue('long enough', 'long enough')).toBeNull();
  });
});

const run = (state: PinFlowState, events: PinFlowEvent[]) => events.reduce(pinFlowReducer, state);

describe('PIN flow', () => {
  test('set a first PIN: enter, confirm, done', () => {
    const s = run(startPinFlow('set', false), [
      { type: 'entered', pin: '2580' },
      { type: 'confirmed', pin: '2580' },
    ]);
    expect(s.step).toBe('done');
    expect(pinToSave(s)).toBe('2580');
  });

  test('a mismatch goes back to choosing, with a message', () => {
    const s = run(startPinFlow('set', false), [
      { type: 'entered', pin: '2580' },
      { type: 'confirmed', pin: '2581' },
    ]);
    expect(s).toMatchObject({ step: 'enter', error: 'mismatch', first: '' });
    expect(pinToSave(s)).toBeNull();
  });

  test('an invalid PIN stays on the same step', () => {
    expect(run(startPinFlow('set', false), [{ type: 'entered', pin: '12' }])).toMatchObject({ step: 'enter', error: 'invalid' });
  });

  test('change and remove verify the current PIN first', () => {
    const change = startPinFlow('change', true);
    expect(change.step).toBe('verify');
    // Steps can't be skipped.
    expect(run(change, [{ type: 'entered', pin: '1111' }]).step).toBe('verify');
    const changed = run(change, [{ type: 'verified' }, { type: 'entered', pin: '123456' }, { type: 'confirmed', pin: '123456' }]);
    expect(pinToSave(changed)).toBe('123456');

    const removed = run(startPinFlow('remove', true), [{ type: 'verified' }]);
    expect(removed.step).toBe('done');
    expect(pinToSave(removed)).toBeNull();
  });

  test('restart returns to the first step', () => {
    const s = run(startPinFlow('change', true), [{ type: 'verified' }, { type: 'entered', pin: '2580' }, { type: 'restart' }]);
    expect(s).toMatchObject({ step: 'verify', first: '' });
  });
});
