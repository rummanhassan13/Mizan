import { CITIES } from '../cities';
import { foldLatin } from '../fold';

describe('foldLatin', () => {
  it('removes accents and lowercases', () => {
    expect(foldLatin('Şanlıurfa')).toBe('sanliurfa');
    expect(foldLatin('São Paulo')).toBe('sao paulo');
    expect(foldLatin('İzmir')).toBe('izmir');
    expect(foldLatin('Malmö')).toBe('malmo');
    expect(foldLatin('Straße')).toBe('strasse');
  });

  it('gives the same result when the engine has no String.prototype.normalize', () => {
    const original = String.prototype.normalize;
    const names = CITIES.map((c) => c.name);
    const withNormalize = names.map(foldLatin);
    try {
      // Simulate an engine without normalization support.
      (String.prototype as { normalize?: unknown }).normalize = undefined;
      expect(names.map(foldLatin)).toEqual(withNormalize);
    } finally {
      String.prototype.normalize = original;
    }
  });
});
