import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

export type FoundPlace = { name: string; lat: number; lon: number; address: string };

type Native = {
  searchNearby(lat: number, lon: number, query: string, radius: number): Promise<FoundPlace[]>;
};

// Only on iPhone. Missing (web, Expo Go) -> null.
const native = Platform.OS === 'ios' ? requireOptionalNativeModule<Native>('PlaceSearch') : null;

export const placeSearchAvailable = !!native;

/** Apple Maps search near a spot. Throws if the search fails (e.g. no signal). */
export async function searchNearby(lat: number, lon: number, query: string, radius: number): Promise<FoundPlace[]> {
  if (!native) return [];
  return native.searchNearby(lat, lon, query, radius);
}
