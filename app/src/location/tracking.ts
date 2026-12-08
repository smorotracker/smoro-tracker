/**
 * Background tracking (design agreed with codie, 8 Dec 2026):
 *
 * 1. Always-on positions from iOS live updates (expo-location "next" API). iOS pauses them
 *    by itself while the phone sits still and resumes on movement, and on iOS 17+ it
 *    relaunches a terminated app for them. Force-quit relaunch is UNPROVEN on iOS 26:
 *    test it on a real phone.
 * 2. Geofences on saved places (Home, the Shed, wholesalers) for exact arrive/leave times.
 *    iOS watches at most 20.
 * 3. Driving detection (Core Motion "automotive"): switch to the high-accuracy navigation
 *    profile only while driving, for exact transit times, then back to the default profile.
 */
import * as Location from 'expo-location';
import { defineLocationTask, LocationProfile, LocationUpdatesHandle } from 'expo-location/next';
import * as TaskManager from 'expo-task-manager';
import type { SavedPlace } from '../engine';
import { appendEvents } from '../storage/events';

export const POSITION_TASK = 'smoro-positions';
export const GEOFENCE_TASK = 'smoro-geofence';
const IOS_REGION_LIMIT = 20;

// Tasks must be defined at the top level of a module imported at startup (see _layout.tsx).
defineLocationTask({
  taskName: POSITION_TASK,
  onPosition: (p) => {
    void appendEvents([{ t: p.timestamp, lat: p.coordinates.latitude, lon: p.coordinates.longitude, kind: 'ping' }]);
  },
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

let profile: LocationProfile = LocationProfile.DEFAULT;
let motionSub: Location.LocationSubscription | null = null;

async function startPositions(next: LocationProfile): Promise<void> {
  const handle = new LocationUpdatesHandle(POSITION_TASK);
  if (await handle.hasStarted()) {
    if (next === profile) return;
    await handle.stop();
  }
  profile = next;
  await handle.withProfile(next).start();
}

/** Asks for When In Use, then Always, then Motion. Returns true only with Always. */
export async function requestPermissions(): Promise<boolean> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== 'granted') return false;
  const bg = await Location.requestBackgroundPermissionsAsync();
  if (bg.status !== 'granted') return false;
  // Motion is optional: without it, tracking still works, just without driving detection.
  await Location.requestMotionActivityPermissionsAsync().catch(() => undefined);
  return true;
}

export async function startTracking(places: SavedPlace[]): Promise<void> {
  await startPositions(LocationProfile.DEFAULT);
  await updateGeofences(places);
  await watchDriving();
}

/** GPS-heavy navigation profile only while driving. */
async function watchDriving(): Promise<void> {
  if (motionSub) return;
  const perm = await Location.getMotionActivityPermissionsAsync();
  if (!perm.granted) return;
  motionSub = await Location.watchMotionActivityAsync((m) => {
    const a = m.activities.automotive;
    const driving = a.detected && a.confidence >= Location.MotionActivityConfidence.Medium;
    void startPositions(driving ? LocationProfile.AUTOMOTIVE_NAVIGATION : LocationProfile.DEFAULT);
  });
}

export async function updateGeofences(places: SavedPlace[]): Promise<void> {
  // TODO: when there are more than 20 places, watch the 20 nearest.
  const regions: Location.LocationRegion[] = places.slice(0, IOS_REGION_LIMIT).map((p) => ({
    identifier: p.id,
    latitude: p.lat,
    longitude: p.lon,
    radius: Math.max(p.radius, 100), // iOS geofences are unreliable under ~100 m
    notifyOnEnter: true,
    notifyOnExit: true,
  }));
  if (regions.length === 0) {
    if (await Location.hasStartedGeofencingAsync(GEOFENCE_TASK)) await Location.stopGeofencingAsync(GEOFENCE_TASK);
    return;
  }
  await Location.startGeofencingAsync(GEOFENCE_TASK, regions);
}

export async function isTracking(): Promise<boolean> {
  return new LocationUpdatesHandle(POSITION_TASK).hasStarted();
}

export async function stopTracking(): Promise<void> {
  motionSub?.remove();
  motionSub = null;
  const handle = new LocationUpdatesHandle(POSITION_TASK);
  if (await handle.hasStarted()) await handle.stop();
  if (await Location.hasStartedGeofencingAsync(GEOFENCE_TASK)) await Location.stopGeofencingAsync(GEOFENCE_TASK);
}
