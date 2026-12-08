import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import type { LocationEvent, SavedPlace } from '../engine';
import { appendEvents } from '../storage/events';

export const LOCATION_TASK = 'smoro-location';
export const GEOFENCE_TASK = 'smoro-geofence';

// iOS can watch at most 20 regions at once.
const IOS_REGION_LIMIT = 20;

// Tasks must be defined at the top level, so this file is imported from index.ts.
TaskManager.defineTask<{ locations: Location.LocationObject[] }>(LOCATION_TASK, async ({ data, error }) => {
  if (error || !data) return;
  const events: LocationEvent[] = data.locations.map((l) => ({
    t: l.timestamp,
    lat: l.coords.latitude,
    lon: l.coords.longitude,
    kind: 'ping',
  }));
  await appendEvents(events);
});

TaskManager.defineTask<{ eventType: Location.GeofencingEventType; region: Location.LocationRegion }>(
  GEOFENCE_TASK,
  async ({ data, error }) => {
    if (error || !data) return;
    const { eventType, region } = data;
    await appendEvents([
      {
        t: Date.now(),
        lat: region.latitude,
        lon: region.longitude,
        kind: eventType === Location.GeofencingEventType.Enter ? 'enter' : 'exit',
        placeId: region.identifier,
      },
    ]);
  },
);

/** Asks for When In Use, then Always. Returns true only with Always. */
export async function requestPermissions(): Promise<boolean> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== 'granted') return false;
  const bg = await Location.requestBackgroundPermissionsAsync();
  return bg.status === 'granted';
}

/**
 * Starts background tracking: movement pings plus geofences on saved places.
 * Geofences give exact arrive and leave times at the Shed, wholesalers and home,
 * which fixes the long-stillness gap OwnTracks had.
 */
export async function startTracking(places: SavedPlace[]): Promise<void> {
  if (!(await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK))) {
    await Location.startLocationUpdatesAsync(LOCATION_TASK, {
      accuracy: Location.Accuracy.Balanced,
      distanceInterval: 200,
      // Batch updates in the background to save battery.
      deferredUpdatesDistance: 500,
      deferredUpdatesInterval: 5 * 60 * 1000,
      pausesUpdatesAutomatically: false,
      activityType: Location.ActivityType.Other,
      showsBackgroundLocationIndicator: false,
    });
  }
  await updateGeofences(places);
}

export async function updateGeofences(places: SavedPlace[]): Promise<void> {
  // Home, the Shed and the closest places first. TODO: pick the 20 nearest when there are more.
  const regions: Location.LocationRegion[] = places.slice(0, IOS_REGION_LIMIT).map((p) => ({
    identifier: p.id,
    latitude: p.lat,
    longitude: p.lon,
    // iOS geofences are unreliable under ~100 m.
    radius: Math.max(p.radius, 100),
    notifyOnEnter: true,
    notifyOnExit: true,
  }));
  if (regions.length === 0) {
    if (await Location.hasStartedGeofencingAsync(GEOFENCE_TASK)) await Location.stopGeofencingAsync(GEOFENCE_TASK);
    return;
  }
  await Location.startGeofencingAsync(GEOFENCE_TASK, regions);
}

export async function stopTracking(): Promise<void> {
  if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) await Location.stopLocationUpdatesAsync(LOCATION_TASK);
  if (await Location.hasStartedGeofencingAsync(GEOFENCE_TASK)) await Location.stopGeofencingAsync(GEOFENCE_TASK);
}
