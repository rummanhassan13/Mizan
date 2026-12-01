import type { City } from './cities';
import { nearestCity } from './search';

/**
 * A chosen location in the shape settings store it. Pure, so screens and
 * tests can build one from a city pick or a GPS fix alike.
 */

export interface Place {
  latitude: number;
  longitude: number;
  /** City name to show, or null when unknown. */
  city: string | null;
  /** ISO 3166-1 alpha-2, upper case, or null when unknown. */
  countryCode: string | null;
  /** IANA time zone when known (from the city list or the geocoder). */
  timeZone: string | null;
  /** Where it came from: the device's GPS, or the offline city list. */
  source: 'device' | 'list';
}

/** Decimal places kept for device positions: 2 ≈ 1.1 km, plenty for prayer times. */
export const COARSE_DECIMALS = 2;

/** Rounds a coordinate to about a kilometre, so no precise position is ever stored. */
export function coarsen(value: number, decimals = COARSE_DECIMALS): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

/** A place from a city in the offline list. */
export function placeFromCity(city: City): Place {
  return {
    latitude: city.latitude,
    longitude: city.longitude,
    city: city.name,
    countryCode: city.countryCode,
    timeZone: city.timeZone,
    source: 'list',
  };
}

/** Within this distance the nearest listed city is used to name a GPS position. */
export const NEAREST_CITY_MAX_KM = 60;

/**
 * A place from a device position plus whatever the geocoder found. Missing
 * names, country and time zone fall back to the nearest listed city when it
 * is within NEAREST_CITY_MAX_KM; further out they stay null rather than guess.
 * Coordinates are always coarsened before they are kept.
 */
export function placeFromPosition(
  position: { latitude: number; longitude: number },
  geocoded: { city?: string | null; countryCode?: string | null; timeZone?: string | null } = {},
): Place {
  const latitude = coarsen(position.latitude);
  const longitude = coarsen(position.longitude);
  const near = nearestCity({ latitude, longitude });
  const close = near.distanceKm <= NEAREST_CITY_MAX_KM;
  const countryCode = geocoded.countryCode?.trim().toUpperCase() || (close ? near.city.countryCode : null);
  return {
    latitude,
    longitude,
    city: geocoded.city?.trim() || (close ? near.city.name : null),
    countryCode,
    timeZone: geocoded.timeZone || (close ? near.city.timeZone : null),
    source: 'device',
  };
}

/** The settings fields a place fills in: pass straight to the settings update. */
export function settingsPatchForPlace(place: Place): {
  lat: number;
  lng: number;
  city: string | null;
  countryCode: string | null;
} {
  return {
    lat: place.latitude,
    lng: place.longitude,
    city: place.city,
    countryCode: place.countryCode,
  };
}
