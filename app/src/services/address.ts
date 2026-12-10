// Street address for a spot, from the phone's map service (Apple). Cached so the same job isn't looked up twice.
// iPhone only; returns null on web, offline or when Apple has no answer.
import * as Location from 'expo-location';
import { Platform } from 'react-native';

export type Address = { street: string | null; suburb: string | null };

const cache = new Map<string, Promise<Address | null>>();
const key = (lat: number, lon: number) => `${lat.toFixed(4)},${lon.toFixed(4)}`; // ~10 m

export function addressFor(lat: number, lon: number): Promise<Address | null> {
  if (Platform.OS === 'web') return Promise.resolve(null);
  const k = key(lat, lon);
  let p = cache.get(k);
  if (!p) {
    p = Location.reverseGeocodeAsync({ latitude: lat, longitude: lon })
      .then(([a]) => (a ? { street: [a.streetNumber, a.street].filter(Boolean).join(' ') || null, suburb: a.district ?? a.city ?? null } : null))
      .catch(() => {
        cache.delete(k); // try again next time
        return null;
      });
    cache.set(k, p);
  }
  return p;
}
