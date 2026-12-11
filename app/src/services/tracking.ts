import * as BackgroundTask from 'expo-background-task';
import * as Location from 'expo-location';
import type * as LocationNext from 'expo-location/next';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { distance } from '../engine/geo';
import { dayKey } from '../engine/time';
import { Ping, Place } from '../engine/types';
import { runCloser } from './days';
import { askEarlyHome, sendShiftAlert } from './notify';
import { remindIfLeftWhileOn } from './clock';
import { syncLiveStatus } from './liveStatus';
import { findWholesalers } from './wholesalers';
import { autoCloudBackup } from './icloud';
import { applyClockQueue } from './intents';
import { applySettings } from './engineSettings';
import { askBreaks } from './breaks';
import { getSettings, makeStore } from './store';

// The new location API has no web version, so it's only loaded on the phone.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const next: typeof LocationNext | null = Platform.OS === 'web' ? null : require('expo-location/next');

// Background location tracking. No clock on/off buttons: this runs all the time.
//
// Three parts:
// 1. Location updates from iOS live updates (expo-location "next" API). iOS pauses them while
//    the phone is still and resumes on movement, and on iOS 17+ relaunches the app for them
//    after it was closed. (Relaunch after a force-quit is UNPROVEN on iOS 26: test on a phone.)
//    Driving detection (Core Motion "automotive") switches to the navigation profile only
//    while driving, for exact transit times, then back to the default to save battery.
// 2. Geofences ("fences"): saved places + a "here" fence around wherever the phone stopped.
//    When the phone leaves a fence, iOS wakes the app with the exact leaving time.
//    This fixes the old OwnTracks problem of long gaps while standing still on site.
// 3. A background task that runs the day closer.

export const LOCATION_TASK = 'smoro-location';
export const FENCE_TASK = 'smoro-fences';
export const CLOSER_TASK = 'smoro-closer';

const HERE_RADIUS = 150; // metres
const FENCE_FIX_M = 65; // only move the "here" fence on a fix this sharp or better
const MAX_FENCES = 20; // iOS limit

let hereFence: { lat: number; lon: number } | null = null;

async function afterNewData() {
  await applyClockQueue(); // Siri / Action Button clock on or off since last time
  const settings = await getSettings();
  applySettings(settings);
  const today = await runCloser(settings);
  if (today.askEarlyHome) await askEarlyHome(today.day, settings.demo);
  else await sendShiftAlert(today, settings);
  await remindIfLeftWhileOn(today, settings);
  await askBreaks(today, settings);
  await syncLiveStatus(today, null, { demo: settings.demo, inForeground: false });
  await findWholesalers(today.day, settings);
  await autoCloudBackup();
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

// Pings are written one batch at a time, so two quick deliveries can't overwrite each other.
let writeQueue: Promise<void> = Promise.resolve();
function queued(fn: () => Promise<void>): Promise<void> {
  writeQueue = writeQueue.then(fn).catch(() => {});
  return writeQueue;
}

async function onPositions(pings: Ping[]) {
  await queued(() => recordPings(pings));
  // Move the "here" fence when the phone has moved away from it. Only on a sharp fix: a fuzzy
  // one (cell towers, indoors) would put the fence in the wrong spot and miss the leaving time.
  const last = pings[pings.length - 1];
  const sharp = last && (last.acc === undefined || last.acc <= FENCE_FIX_M);
  if (last && sharp && (!hereFence || distance(hereFence, last) > HERE_RADIUS)) {
    hereFence = { lat: last.lat, lon: last.lon };
    await setFences(await makeStore(false).getPlaces(), hereFence).catch(() => {});
  }
  await afterNewData();
}

let profile: LocationNext.LocationProfile | null = null;
let motionSub: Location.LocationSubscription | null = null;

async function startPositions(want: LocationNext.LocationProfile) {
  if (!next) return;
  const handle = new next.LocationUpdatesHandle(LOCATION_TASK);
  if (await handle.hasStarted()) {
    if (want === profile) return;
    await handle.stop();
  }
  profile = want;
  await handle.withProfile(want).start();
}

/** High-accuracy navigation profile only while driving. Optional: needs Motion permission. */
async function watchDriving(ask = true) {
  if (motionSub) return;
  const perm = await (ask ? Location.requestMotionActivityPermissionsAsync() : Location.getMotionActivityPermissionsAsync()).catch(() => null);
  if (!perm?.granted) return;
  let wasDriving = false;
  motionSub = await Location.watchMotionActivityAsync((m) => {
    const a = m.activities.automotive;
    const driving = a.detected && a.confidence >= Location.MotionActivityConfidence.Medium;
    void startPositions(driving ? next!.LocationProfile.AUTOMOTIVE_NAVIGATION : next!.LocationProfile.DEFAULT).catch(() => {});
    // Just stopped driving: take one sharp GPS fix so the arrival spot and time are exact,
    // instead of waiting for whatever reading iOS sends next.
    if (wasDriving && !driving) void arrivalFix();
    wasDriving = driving;
  });
}

/** One best-accuracy fix, recorded like any other reading. Quietly does nothing if it fails. */
async function arrivalFix() {
  try {
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.BestForNavigation });
    await onPositions([
      { t: pos.timestamp, lat: pos.coords.latitude, lon: pos.coords.longitude, acc: pos.coords.accuracy ?? undefined },
    ]);
  } catch {
    // No fix right now: the normal updates carry on.
  }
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
  next!.defineLocationTask({
    taskName: LOCATION_TASK,
    onPosition: (p) => {
      void onPositions([
        {
          t: p.timestamp,
          lat: p.coordinates.latitude,
          lon: p.coordinates.longitude,
          acc: p.horizontalAccuracy ?? undefined,
        },
      ]);
    },
  });

  TaskManager.defineTask<{ eventType: Location.LocationGeofencingEventType; region: Location.LocationRegion }>(
    FENCE_TASK,
    async ({ data, error }) => {
      if (error || !data) return;
      const { eventType, region } = data;
      await queued(() => recordPings([
        {
          t: Date.now(),
          lat: region.latitude,
          lon: region.longitude,
          kind: eventType === Location.LocationGeofencingEventType.Exit ? 'exit' : 'enter',
          region: region.identifier,
        },
      ]));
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

export type StartResult = 'ok' | 'no-foreground' | 'no-background' | 'no-precise' | 'unavailable';

export async function startTracking(): Promise<StartResult> {
  if (Platform.OS === 'web') return 'unavailable';
  const fg = await Location.requestForegroundPermissionsAsync();
  if (!fg.granted) return 'no-foreground';
  const bg = await Location.requestBackgroundPermissionsAsync();
  if (!bg.granted) return 'no-background';
  // iPhone "Precise Location" off gives fixes kilometres wide: hours can't be worked out from that.
  if (fg.ios?.accuracy === 'reduced') return 'no-precise';

  await startPositions(next!.LocationProfile.DEFAULT);
  await watchDriving();
  const here = await Location.getLastKnownPositionAsync();
  hereFence = here ? { lat: here.coords.latitude, lon: here.coords.longitude } : null;
  await setFences(await makeStore(false).getPlaces(), hereFence);
  await BackgroundTask.registerTaskAsync(CLOSER_TASK, { minimumInterval: 30 }).catch(() => {});
  return 'ok';
}

export async function stopTracking() {
  if (Platform.OS === 'web') return;
  motionSub?.remove();
  motionSub = null;
  const handle = new next!.LocationUpdatesHandle(LOCATION_TASK);
  if (await handle.hasStarted()) await handle.stop();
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

/**
 * App start with tracking already on: pick up where it left off without asking for anything.
 * iOS keeps location running by itself, but the driving watcher and the "here" fence live in
 * the app's memory, so they are lost when iOS relaunches the app. Returns false if location
 * "Always" was taken away in iPhone Settings, so the switch can show it is off.
 */
export async function resumeTracking(): Promise<boolean> {
  if (Platform.OS === 'web' || !next) return false;
  const fg = await Location.getForegroundPermissionsAsync().catch(() => null);
  const bg = await Location.getBackgroundPermissionsAsync().catch(() => null);
  if (fg && bg && (!fg.granted || !bg.granted)) return false; // a clear no. If the check itself failed, don't switch off.
  const handle = new next.LocationUpdatesHandle(LOCATION_TASK);
  if (!(await handle.hasStarted().catch(() => false))) await startPositions(next.LocationProfile.DEFAULT).catch(() => {});
  await watchDriving(false);
  if (!hereFence) {
    const here = await Location.getLastKnownPositionAsync().catch(() => null);
    hereFence = here ? { lat: here.coords.latitude, lon: here.coords.longitude } : null;
    await setFences(await makeStore(false).getPlaces(), hereFence).catch(() => {});
  }
  return true;
}
