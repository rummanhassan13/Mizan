import { mixHex, parseHex, rgba, toHex } from '../colour';
import { CATEGORY_GLYPHS, eightPointStar, pathNumbers } from '../glyphs';
import { hashString, hashUnit } from '../hash';
import { lerpVisual, sceneColours, visualFor, visualKey } from '../styles';
import { palette, shadeColour } from '../../theme/palette';

describe('colour', () => {
  it('parses and formats hex', () => {
    expect(parseHex('#1F7A5A')).toEqual({ r: 31, g: 122, b: 90 });
    expect(parseHex('#fff')).toEqual({ r: 255, g: 255, b: 255 });
    expect(toHex({ r: 31, g: 122, b: 90 })).toBe('#1f7a5a');
    expect(() => parseHex('nope')).toThrow();
  });

  it('mixes', () => {
    expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mixHex('#000000', '#ffffff', 2)).toBe('#ffffff');
  });

  it('formats rgba', () => expect(rgba('#ff0000', 0.5)).toBe('rgba(255, 0, 0, 0.5)'));
});

describe('marble looks', () => {
  it('shades good marbles in the category colour', () => {
    expect(visualFor('good', 'body', 2).base).toBe(shadeColour('body', 2));
  });

  it('makes intended marbles translucent', () => {
    expect(visualFor('intended', 'ilm', 0).alpha).toBeLessThan(visualFor('good', 'ilm', 0).alpha);
  });

  it('uses ember for slips, duller than good glass', () => {
    const s = visualFor('slipped', 'ilm', 0);
    expect(s.base).toBe(palette.ember);
    expect(s.highlight).toBeLessThan(visualFor('good', 'ilm', 0).highlight);
  });

  it('uses pearl, gold and crystal', () => {
    expect(visualFor('tawbah', 'ilm', 0).base).toBe(palette.pearl);
    expect(visualFor('gold', 'ilm', 0).base).toBe(palette.lanternGold);
    expect(visualFor('resisted', 'ilm', 0).base).toBe(palette.crystal);
  });

  it('blends ember into pearl with a glow that peaks midway', () => {
    const a = visualFor('slipped', 'body', 0);
    const b = visualFor('tawbah', 'body', 0);
    expect(lerpVisual(a, b, 0).base).toBe(a.base.toLowerCase());
    expect(lerpVisual(a, b, 1).base).toBe(b.base.toLowerCase());
    expect(lerpVisual(a, b, 0.5).glow).toBeCloseTo(1, 6);
    expect(lerpVisual(a, b, 1).glow).toBeCloseTo(0, 6);
  });

  it('keys visuals stably', () => {
    expect(visualKey(visualFor('good', 'body', 0))).toBe(visualKey(visualFor('good', 'body', 0)));
    expect(visualKey(visualFor('good', 'body', 0))).not.toBe(visualKey(visualFor('good', 'body', 1)));
  });

  it('has scene colours for both schemes', () => {
    expect(sceneColours('light').haze).toBeTruthy();
    expect(sceneColours('dark').nicheTop).not.toBe(sceneColours('light').nicheTop);
  });
});

describe('glyphs', () => {
  it('has one glyph per category, inside the unit circle', () => {
    for (const path of Object.values(CATEGORY_GLYPHS)) {
      expect(path.startsWith('M')).toBe(true);
      for (const n of pathNumbers(path)) expect(Math.abs(n)).toBeLessThanOrEqual(1);
    }
  });

  it('draws an eight-point star with 16 vertices', () => {
    expect((eightPointStar().match(/[ML]/g) ?? []).length).toBe(16);
  });
});

describe('hash', () => {
  it('is stable and in range', () => {
    expect(hashString('abc')).toBe(hashString('abc'));
    const u = hashUnit('good:h1:2026-12-01');
    expect(u).toBeGreaterThanOrEqual(0);
    expect(u).toBeLessThan(1);
    expect(hashUnit('x', 'a')).not.toBe(hashUnit('x', 'b'));
  });
});
