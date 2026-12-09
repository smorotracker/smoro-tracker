import * as BackgroundTask from 'expo-background-task';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { distance } from '../engine/geo';
import { dayKey } from '../engine/time';
import { Ping, Place } from '../engine/types';
import { runCloser } from './days';
import { askEarlyHome } from './notify';
import { getSettings, makeStore } from './store';
import { checkEarlyStarts, findWholesalers } from './wholesalers';

// Background location tracking. No clock on/off buttons: this runs all the time.
//
// Two parts:
// 1. Location updates every ~50 m of movement (driving trail, arrivals).
// 2. Geofences ("fences"): saved places + a "here" fence around wherever the phone stopped.
//    When the phone leaves a fence, iOS wakes the app with the exact leaving time.
//    This fixes the old OwnTracks problem of long gaps while standing still on site.

export const LOCATION_TASK = 'smoro-location';
export const FENCE_TASK = 'smoro-fences';
export const CLOSER_TASK = 'smoro-closer';

const HERE_RADIUS = 150; // metres
const MAX_FENCES = 20; // iOS limit

let hereFence: { lat: number; lon: number } | null = null;

async function afterNewData() {
  const settings = await getSettings();
  const today = await runCloser(settings);
  if (today.askEarlyHome) await askEarlyHome(today.day, settings.demo);
}

async function recordPings(pings: Ping[]) {
  const settings = await getSettings();
  if (settings.demo || !settings.tracking) return;
  const store = makeStore(false);
  // Group by day. Day off (full day): tracking disabled, drop pings.
  const byDay = new Map<string, Ping[]>();
  for (const p of pings) {
    const d = dayKey(p.t);
    byDay.set(d, [...(byDay.get(d) ?? []), p]);
  }
  for (const [day, list] of byDay) {
    const off = await store.getDayOff(day);
    const keep = off ? list.filter((p) => off.half && p.t <= off.at) : list;
    if (keep.length) await store.addPings(day, keep);
  }
  const last = pings.filter((p) => p.kind !== 'exit').pop();
  if (last) await store.saveLastPing(last);
}

async function setFences(places: Place[], here: { lat: number; lon: number } | null) {
  const regions: Location.LocationRegion[] = places.slice(0, MAX_FENCES - 1).map((p) => ({
    identifier: p.id,
    latitude: p.lat,
    longitude: p.lon,
    radius: Math.max(p.radius, 100), // iOS is unreliable under ~100 m
    notifyOnEnter: true,
    notifyOnExit: true,
  }));
  if (here) {
    regions.push({
      identifier: 'here',
      latitude: here.lat,
      longitude: here.lon,
      radius: HERE_RADIUS,
      notifyOnEnter: false,
      notifyOnExit: true,
    });
  }
  await Location.startGeofencingAsync(FENCE_TASK, regions);
}

if (Platform.OS !== 'web') {
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(LOCATION_TASK, async ({ data, error }) => {
    if (error || !data) return;
    const pings: Ping[] = data.locations.map((l) => ({
      t: l.timestamp,
      lat: l.coords.latitude,
      lon: l.coords.longitude,
      acc: l.coords.accuracy ?? undefined,
    }));
    await recordPings(pings);

    // Stopped somewhere new? Check if it is a wholesaler (auto-save, Codie checks later).
    const addedPlace = await findWholesalers().catch(() => false);
    // Morning "Start earlier?" offers: drop servo / cafe / shop stops.
    await checkEarlyStarts().catch(() => {});

    // Move the "here" fence when the phone has moved away from it.
    const last = pings[pings.length - 1];
    if (last && (addedPlace || !hereFence || distance(hereFence, last) > HERE_RADIUS)) {
      hereFence = { lat: last.lat, lon: last.lon };
      await setFences(await makeStore(false).getPlaces(), hereFence).catch(() => {});
    }
    await afterNewData();
  });

  TaskManager.defineTask<{ eventType: Location.GeofencingEventType; region: Location.LocationRegion }>(
    FENCE_TASK,
    async ({ data, error }) => {
      if (error || !data) return;
      const { eventType, region } = data;
      await recordPings([
        {
          t: Date.now(),
          lat: region.latitude,
          lon: region.longitude,
          kind: eventType === Location.GeofencingEventType.Exit ? 'exit' : 'enter',
          region: region.identifier,
        },
      ]);
      await afterNewData();
    },
  );

  TaskManager.defineTask(CLOSER_TASK, async () => {
    try {
      await afterNewData();
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

export type StartResult = 'ok' | 'no-foreground' | 'no-background' | 'unavailable';

export async function startTracking(): Promise<StartResult> {
  if (Platform.OS === 'web') return 'unavailable';
  const fg = await Location.requestForegroundPermissionsAsync();
  if (!fg.granted) return 'no-foreground';
  const bg = await Location.requestBackgroundPermissionsAsync();
  if (!bg.granted) return 'no-background';

  await Location.startLocationUpdatesAsync(LOCATION_TASK, {
    accuracy: Location.Accuracy.Balanced,
    distanceInterval: 50,
    activityType: Location.ActivityType.AutomotiveNavigation,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: false,
  });
  const here = await Location.getLastKnownPositionAsync();
  hereFence = here ? { lat: here.coords.latitude, lon: here.coords.longitude } : null;
  await setFences(await makeStore(false).getPlaces(), hereFence);
  await BackgroundTask.registerTaskAsync(CLOSER_TASK, { minimumInterval: 30 }).catch(() => {});
  return 'ok';
}

export async function stopTracking() {
  if (Platform.OS === 'web') return;
  if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) await Location.stopLocationUpdatesAsync(LOCATION_TASK);
  if (await Location.hasStartedGeofencingAsync(FENCE_TASK)) await Location.stopGeofencingAsync(FENCE_TASK);
  await BackgroundTask.unregisterTaskAsync(CLOSER_TASK).catch(() => {});
}

/** Call after saved places change so their fences update. */
export async function refreshFences() {
  if (Platform.OS === 'web') return;
  if (!(await Location.hasStartedGeofencingAsync(FENCE_TASK))) return;
  await setFences(await makeStore(false).getPlaces(), hereFence);
}

export async function currentPosition() {
  if (Platform.OS === 'web') return null;
  const fg = await Location.requestForegroundPermissionsAsync();
  if (!fg.granted) return null;
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  return { lat: pos.coords.latitude, lon: pos.coords.longitude };
}

/** Address -> map position (Apple's geocoder on iPhone). null if not found or not available. */
export async function findAddress(address: string) {
  if (Platform.OS === 'web') return null;
  try {
    const [hit] = await Location.geocodeAsync(address);
    return hit ? { lat: hit.latitude, lon: hit.longitude } : null;
  } catch {
    return null;
  }
}

const addressCache = new Map<string, string | null>();

/** Map position -> short street address (Apple's geocoder on iPhone). */
export async function lookupAddress(lat: number, lon: number): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  const key = `${lat.toFixed(4)},${lon.toFixed(4)}`;
  if (addressCache.has(key)) return addressCache.get(key)!;
  try {
    const [a] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lon });
    const street = [a?.streetNumber, a?.street].filter(Boolean).join(' ');
    const text = a ? [street || a.name, a.district || a.city].filter(Boolean).join(', ') : null;
    addressCache.set(key, text || null);
    return text || null;
  } catch {
    return null;
  }
}
