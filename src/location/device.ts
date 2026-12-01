import * as Location from 'expo-location';
import { coarsen, placeFromPosition, type Place } from './place';

/**
 * expo-location wrapper. Only foreground permission, only a coarse fix
 * (rounded to about 1 km before anything else sees it), used once to set
 * prayer times. Nothing is sent anywhere; reverse geocoding uses the OS
 * geocoder and falls back to the offline city list when it fails.
 */

export type LocationPermission = 'granted' | 'denied' | 'blocked' | 'undetermined';

function toPermission(r: Location.LocationPermissionResponse): LocationPermission {
  if (r.granted) return 'granted';
  if (r.status === Location.PermissionStatus.UNDETERMINED) return 'undetermined';
  return r.canAskAgain ? 'denied' : 'blocked';
}

/** Current foreground permission, without prompting. `blocked` means "open settings". */
export async function getLocationPermission(): Promise<LocationPermission> {
  return toPermission(await Location.getForegroundPermissionsAsync());
}

/** Asks for foreground location permission (prompts only if the OS still allows it). */
export async function requestLocationPermission(): Promise<LocationPermission> {
  const current = await Location.getForegroundPermissionsAsync();
  if (current.granted || !current.canAskAgain) return toPermission(current);
  return toPermission(await Location.requestForegroundPermissionsAsync());
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(null), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e: unknown) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

/**
 * A coarse position (rounded to ~1 km), or null if location is off,
 * permission is missing, or no fix arrives within `timeoutMs`.
 * Uses a recent last-known fix when there is one, to save battery.
 */
export async function getCoarsePosition(options: { timeoutMs?: number } = {}): Promise<Coordinates | null> {
  try {
    if (!(await Location.getForegroundPermissionsAsync()).granted) return null;
    if (!(await Location.hasServicesEnabledAsync())) return null;
    const recent = await Location.getLastKnownPositionAsync({ maxAge: 30 * 60_000, requiredAccuracy: 5_000 });
    const fix =
      recent ??
      (await withTimeout(
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }),
        options.timeoutMs ?? 15_000,
      ));
    if (!fix) return null;
    return { latitude: coarsen(fix.coords.latitude), longitude: coarsen(fix.coords.longitude) };
  } catch {
    return null;
  }
}

/**
 * Names a position: city and ISO country code from the OS geocoder, falling
 * back to the nearest city in the offline list when the geocoder fails or
 * returns nothing (common offline). Never throws.
 */
export async function reverseGeocode(position: Coordinates): Promise<Place> {
  try {
    const [address] = await withTimeout(Location.reverseGeocodeAsync(position), 8_000).then(
      (r) => r ?? [],
    );
    if (address) {
      return placeFromPosition(position, {
        city: address.city ?? address.subregion ?? address.district ?? null,
        countryCode: address.isoCountryCode,
        timeZone: address.timezone,
      });
    }
  } catch {
    // Fall through to the offline list.
  }
  return placeFromPosition(position);
}

export type LocateResult =
  | { status: 'ok'; place: Place }
  | { status: 'denied' | 'blocked' | 'unavailable' };

/**
 * The whole "use my location" flow: asks permission if needed, takes a
 * coarse fix and names it. `blocked` means the user must enable location in
 * system settings; `unavailable` means no fix (location off or timed out),
 * so offer city search instead.
 */
export async function locateDevice(options: { timeoutMs?: number } = {}): Promise<LocateResult> {
  const permission = await requestLocationPermission();
  if (permission === 'blocked') return { status: 'blocked' };
  if (permission !== 'granted') return { status: 'denied' };
  const position = await getCoarsePosition(options);
  if (!position) return { status: 'unavailable' };
  return { status: 'ok', place: await reverseGeocode(position) };
}
