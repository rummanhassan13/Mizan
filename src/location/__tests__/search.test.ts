import { CITIES } from '../cities';
import { COUNTRY_NAMES, countryName } from '../countries';
import { coarsen, placeFromCity, placeFromPosition, settingsPatchForPlace } from '../place';
import { cityById, cityLabel, distanceKm, nearestCity, normalizeSearchText, searchCities } from '../search';

const names = (q: string, opts?: Parameters<typeof searchCities>[1]) =>
  searchCities(q, opts).map((c) => `${c.name}/${c.countryCode}`);

describe('city data', () => {
  it('has a broad offline list with unique ids', () => {
    expect(CITIES.length).toBeGreaterThanOrEqual(250);
    const ids = CITIES.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('covers the major cities of the focus countries', () => {
    const count = (cc: string) => CITIES.filter((c) => c.countryCode === cc).length;
    const minimums: Record<string, number> = {
      PK: 30, IN: 30, BD: 10, GB: 25, US: 30, CA: 15, SA: 10, AE: 7, QA: 1, KW: 1, BH: 1, OM: 3,
      MY: 10, ID: 20, TR: 12, EG: 10,
    };
    const short = Object.entries(minimums).filter(([cc, min]) => count(cc) < min);
    expect(short).toEqual([]);
  });

  it('uses valid coordinates, country names and IANA time zones', () => {
    for (const c of CITIES) {
      expect(Math.abs(c.latitude)).toBeLessThanOrEqual(90);
      expect(Math.abs(c.longitude)).toBeLessThanOrEqual(180);
      expect(COUNTRY_NAMES[c.countryCode]).toBeDefined();
      expect(() => new Intl.DateTimeFormat('en', { timeZone: c.timeZone })).not.toThrow();
    }
  });

  it("puts every city's time zone roughly where its longitude says", () => {
    // Catches swapped signs or a wrong zone: standard offset vs. solar offset.
    const january = new Date(Date.UTC(2027, 0, 15, 12));
    const offsetHours = (tz: string) => {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        hourCycle: 'h23',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
      }).formatToParts(january);
      const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
      const local = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
      return (local - january.getTime()) / 3_600_000;
    };
    const far = CITIES.filter((c) => Math.abs(offsetHours(c.timeZone) - c.longitude / 15) > 3.6).map(
      (c) => `${c.name}: ${offsetHours(c.timeZone)} vs ${(c.longitude / 15).toFixed(1)}`,
    );
    expect(far).toEqual([]);
  });
});

describe('normalizeSearchText', () => {
  it('folds case, accents, punctuation and letter variants', () => {
    expect(normalizeSearchText('São Paulo')).toBe('sao paulo');
    expect(normalizeSearchText('İzmir')).toBe('izmir');
    expect(normalizeSearchText('Şanlıurfa')).toBe('sanliurfa');
    expect(normalizeSearchText("N'Djamena")).toBe('ndjamena');
    expect(normalizeSearchText('Stoke-on-Trent')).toBe('stoke on trent');
    expect(normalizeSearchText('Malmö')).toBe('malmo');
    // Arabic spellings fold to Urdu letter forms.
    expect(normalizeSearchText('مكة')).toBe(normalizeSearchText('مکہ'));
  });
});

describe('searchCities', () => {
  it('matches prefixes, ignoring case and accents', () => {
    expect(names('kar')[0]).toBe('Karachi/PK');
    expect(names('KARACHI')).toEqual(['Karachi/PK']);
    expect(names('sao')).toContain('São Paulo/BR');
    expect(names('izm')).toEqual(['İzmir/TR']);
    expect(names('sanliurfa')).toEqual(['Şanlıurfa/TR']);
    expect(names('diyarbakir')).toEqual(['Diyarbakır/TR']);
    expect(names('ndja')).toEqual(["N'Djamena/TD"]);
    expect(names('malmo')).toEqual(['Malmö/SE']);
  });

  it('finds old names and other spellings', () => {
    expect(names('bombay')).toEqual(['Mumbai/IN']);
    expect(names('mecca')).toEqual(['Makkah/SA']);
    expect(names('medina')).toEqual(['Madinah/SA']);
    expect(names('chittagong')).toEqual(['Chattogram/BD']);
    expect(names('lyallpur')).toEqual(['Faisalabad/PK']);
  });

  it('finds Urdu and Arabic spellings', () => {
    expect(names('کراچی')).toEqual(['Karachi/PK']);
    expect(names('لاہور')).toEqual(['Lahore/PK']);
    expect(names('مكة')).toEqual(['Makkah/SA']);
  });

  it('matches later words of a name', () => {
    expect(names('york')).toContain('New York/US');
    expect(names('khan')).toEqual(
      expect.arrayContaining(['Rahim Yar Khan/PK', 'Dera Ghazi Khan/PK', 'Dera Ismail Khan/PK']),
    );
  });

  it('ranks exact names first, then prefixes, then aliases', () => {
    expect(names('london')).toEqual(['London/GB', 'London/CA']);
    expect(names('dubai')[0]).toBe('Dubai/AE');
    // "Lahore" before "Larkana" for "la" since the list puts larger cities first.
    const la = names('la');
    expect(la.indexOf('Lahore/PK')).toBeLessThan(la.indexOf('Larkana/PK'));
  });

  it('ranks the preferred country first among equal matches', () => {
    expect(names('london', { preferCountry: 'CA' })).toEqual(['London/CA', 'London/GB']);
    expect(names('hyderabad', { preferCountry: 'in' })[0]).toBe('Hyderabad/IN');
    expect(names('hyderabad', { preferCountry: 'PK' })[0]).toBe('Hyderabad/PK');
  });

  it('narrows by country after a comma', () => {
    expect(names('london, canada')).toEqual(['London/CA']);
    expect(names('london, uk')).toEqual(['London/GB']);
    expect(names('hyderabad, pak')).toEqual(['Hyderabad/PK']);
    expect(names('tripoli, lb')).toEqual(['Tripoli/LB']);
    expect(names('dubai, uae')).toEqual(['Dubai/AE']);
  });

  it('returns nothing for empty or unmatched queries and respects the limit', () => {
    expect(searchCities('')).toEqual([]);
    expect(searchCities('  ,  ')).toEqual([]);
    expect(searchCities('zzzz')).toEqual([]);
    expect(searchCities('a', { limit: 5 })).toHaveLength(5);
  });
});

describe('places', () => {
  it('labels cities with region and country', () => {
    const hyd = searchCities('hyderabad', { preferCountry: 'IN' })[0];
    expect(cityLabel(hyd)).toBe('Hyderabad, Telangana, India');
    expect(cityLabel(cityById('karachi-pk')!)).toBe('Karachi, Pakistan');
    expect(cityLabel(cityById('karachi-pk')!, 'ur')).toBe('Karachi، پاکستان');
    expect(countryName('gb')).toBe('United Kingdom');
    expect(countryName('ZZ')).toBe('ZZ');
  });

  it('measures distance and finds the nearest city', () => {
    const karachi = cityById('karachi-pk')!;
    const lahore = cityById('lahore-pk')!;
    expect(distanceKm(karachi, lahore)).toBeGreaterThan(1000);
    expect(distanceKm(karachi, lahore)).toBeLessThan(1100);
    expect(nearestCity({ latitude: 24.9, longitude: 67.1 }).city.id).toBe('karachi-pk');
    expect(nearestCity({ latitude: 51.52, longitude: -0.1 }).city.id).toBe('london-gb');
  });

  it('builds places and settings patches, coarsening device positions', () => {
    expect(coarsen(24.86789)).toBe(24.87);
    const fromCity = placeFromCity(cityById('dubai-ae')!);
    expect(fromCity).toMatchObject({ city: 'Dubai', countryCode: 'AE', timeZone: 'Asia/Dubai', source: 'list' });
    const gps = placeFromPosition({ latitude: 24.86123, longitude: 67.00987 }, { city: ' Karachi ', countryCode: 'pk' });
    expect(gps).toMatchObject({ latitude: 24.86, longitude: 67.01, city: 'Karachi', countryCode: 'PK', source: 'device' });
    // Geocoder failed: fall back to the nearest listed city when close.
    expect(placeFromPosition({ latitude: 31.5, longitude: 74.3 })).toMatchObject({ city: 'Lahore', countryCode: 'PK' });
    // Far from any listed city: leave the names empty rather than guess.
    expect(placeFromPosition({ latitude: -60, longitude: -140 })).toMatchObject({ city: null, countryCode: null, timeZone: null });
    expect(settingsPatchForPlace(gps)).toEqual({ lat: 24.86, lng: 67.01, city: 'Karachi', countryCode: 'PK' });
  });
});
