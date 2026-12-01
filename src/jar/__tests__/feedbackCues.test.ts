import { SEAL_CUE, TAWBAH_CUE, Throttle, impactVolume, landingCue } from '../feedbackCues';

describe('landing cues', () => {
  it('clinks good marbles with a light tap', () => {
    const c = landingCue('good', 'a', 2);
    expect(c.haptic).toBe('light');
    expect(c.sounds[0].sound).toMatch(/^clink[123]$/);
  });

  it('picks the same clink for the same marble', () => {
    expect(landingCue('good', 'x', 1).sounds[0].sound).toBe(landingCue('good', 'x', 3).sounds[0].sound);
  });

  it('gives slips a duller clink and a heavier tap', () => {
    const c = landingCue('slipped', 'a', 2);
    expect(c.sounds.map((s) => s.sound)).toEqual(['clinkDull']);
    expect(c.haptic).toBe('medium');
  });

  it('adds a quiet chime for gold', () => {
    expect(landingCue('gold', 'a', 2).sounds.map((s) => s.sound)).toContain('chime');
  });

  it('keeps volume in range', () => {
    expect(impactVolume(0)).toBe(0.25);
    expect(impactVolume(100)).toBe(1);
    expect(impactVolume(Number.NaN)).toBe(0.25);
  });

  it('has tawbah and seal cues', () => {
    expect(TAWBAH_CUE.sounds[0].sound).toBe('drop');
    expect(SEAL_CUE.sounds[0].sound).toBe('cork');
  });
});

describe('Throttle', () => {
  it('lets one action through per window', () => {
    const t = new Throttle(50);
    expect(t.allow(0)).toBe(true);
    expect(t.allow(20)).toBe(false);
    expect(t.allow(60)).toBe(true);
  });
});
