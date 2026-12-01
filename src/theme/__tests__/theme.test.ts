import { CATEGORIES } from '../../data/presets';
import { FONT, fontFamiliesFor, maxFontScaleFor, NASTALIQ_LINE_HEIGHT, typographyFor } from '../fonts';
import { palette } from '../palette';
import { createTheme } from '../ThemeProvider';
import { colorsFor, contrastRatio, darkColors, lightColors, mix, resolveScheme, withAlpha } from '../tokens';

describe('resolveScheme', () => {
  test('explicit preference wins', () => {
    expect(resolveScheme('dark', 'light')).toBe('dark');
    expect(resolveScheme('light', 'dark')).toBe('light');
  });
  test('system follows the phone, defaulting to light', () => {
    expect(resolveScheme('system', 'dark')).toBe('dark');
    expect(resolveScheme('system', 'light')).toBe('light');
    expect(resolveScheme('system', null)).toBe('light');
    expect(resolveScheme('system', 'unspecified')).toBe('light');
  });
});

describe('colours', () => {
  test('plan palette is used', () => {
    expect(lightColors.background).toBe('#F6F0E4');
    expect(darkColors.background).toBe('#0E2F36');
    expect(lightColors.text).toBe('#1B2430');
    expect(lightColors.accent).toBe('#C9A24B');
    expect(lightColors.ember).toBe(palette.ember);
    expect(colorsFor('dark')).toBe(darkColors);
  });

  test.each([
    ['light', lightColors],
    ['dark', darkColors],
  ] as const)('%s text is readable (WCAG AA)', (_scheme, c) => {
    expect(contrastRatio(c.text, c.background)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(c.textMuted, c.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(c.textMuted, c.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(c.accentText, c.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(c.danger, c.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(c.success, c.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(c.textOnAccent, c.accent)).toBeGreaterThanOrEqual(4.5);
    for (const cat of CATEGORIES) {
      const cc = c.category[cat.key];
      expect(contrastRatio(cc.text, c.background)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(cc.text, cc.soft)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(cc.on, cc.base)).toBeGreaterThanOrEqual(3);
    }
  });

  test('colour helpers', () => {
    expect(mix('#000000', '#FFFFFF', 0.5)).toBe('#808080');
    expect(mix('#102030', '#102030', 0.3)).toBe('#102030');
    expect(withAlpha('#FF0000', 0.5)).toBe('rgba(255, 0, 0, 0.5)');
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 0);
  });
});

describe('typography', () => {
  test('English uses Fraunces headings and Inter body', () => {
    const t = typographyFor('en');
    expect(t.title.fontFamily).toBe(FONT.serifSemiBold);
    expect(t.body.fontFamily).toBe(FONT.sans);
    expect(t.arabic.fontFamily).toBe(FONT.arabic);
  });

  test('Urdu switches UI text to Nastaliq with taller lines, keeps numerals in Inter', () => {
    const t = typographyFor('ur');
    expect(t.body.fontFamily).toBe(FONT.urdu);
    expect(t.title.fontFamily).toBe(FONT.urduSemiBold);
    expect(t.body.lineHeight / t.body.fontSize).toBeGreaterThanOrEqual(NASTALIQ_LINE_HEIGHT - 0.05);
    expect(t.body.lineHeight).toBeGreaterThan(typographyFor('en').body.lineHeight);
    expect(t.numeric.fontFamily).toBe(FONT.sans);
    expect(t.title.letterSpacing).toBeUndefined();
    expect(t.urdu.writingDirection).toBe('rtl');
  });

  test('font families and scaling caps', () => {
    expect(fontFamiliesFor('ur').arabic).toBe(FONT.arabic);
    expect(maxFontScaleFor('display')).toBeLessThan(maxFontScaleFor('body'));
  });

  test('createTheme', () => {
    const t = createTheme({ scheme: 'dark', language: 'ur', reducedMotion: true });
    expect(t.isDark).toBe(true);
    expect(t.textDirection).toBe('rtl');
    expect(t.reducedMotion).toBe(true);
    expect(t.haptics).toBe(true);
  });
});
