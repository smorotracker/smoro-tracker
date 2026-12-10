// JS side of the Apple Maps business lookup. Null on web and in tests (no native module).
import { requireOptionalNativeModule } from 'expo';

export type Poi = { name: string; category: string; lat: number; lon: number };

type Native = { nearby(lat: number, lon: number, radius: number): Promise<Poi[]> };

const native = requireOptionalNativeModule<Native>('SmoroPoi');

/** Businesses near a spot, or null if the lookup isn't available here. */
export async function nearbyBusinesses(lat: number, lon: number, radius: number): Promise<Poi[] | null> {
  if (!native) return null;
  try {
    return await native.nearby(lat, lon, radius);
  } catch {
    return null;
  }
}
