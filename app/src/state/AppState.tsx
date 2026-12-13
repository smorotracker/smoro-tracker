import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState as RNAppState, Platform } from 'react-native';
import { applySettings } from '../services/engineSettings';
import { autoCloudBackup } from '../services/icloud';
import { applyClockQueue, onClockQueued } from '../services/intents';
import { RULES } from '../engine/rules';
import { dayKey } from '../engine/time';
import { AddedStop, DayOffNote, DayResult, Overrides, Ping, Place, PlaceKind } from '../engine/types';
import { loadDay, peekDay, runCloser } from '../services/days';
import { proActive, storeAvailable } from '../services/purchases';
import { addStopOverrides, removeStopOverrides, clockOffOverrides, clockOnOverrides, setLongShiftReminder, breakAddOverrides, breakAnswerOverrides, breakRemoveOverrides, breakEndOverrides, breakStartOverrides } from '../services/clock';
import { answerEarlyHome, askEarlyHome, listenForAnswers, requestNotificationPermission, setupNotifications, setWeekReminder } from '../services/notify';
import { DEFAULT_SETTINGS, getPhoto, getSettings, makeStore, savePhoto, saveSettings, Settings, WsAsk } from '../services/store';
import { answerWholesaler } from '../services/wholesalers';
import { currentPosition, refreshFences, resumeTracking, StartResult, startTracking, stopTracking } from '../services/tracking';

type TimeField = 'start' | 'finish' | 'lunchMins';

type Ctx = {
  ready: boolean;
  settings: Settings;
  now: number;
  today: string;
  version: number;
  places: Place[];
  lastPing: Ping | null;
  canTrack: boolean;
  updateSettings: (s: Partial<Settings>) => Promise<StartResult | undefined>;
  setField: (day: string, f: TimeField, value: number, auto: number | null) => Promise<void>;
  clockOn: () => Promise<void>; // today, now
  clockOff: (autoFinish: number | null) => Promise<void>; // today, now
  startBreak: () => Promise<void>; // today, now
  endBreak: () => Promise<void>;
  answerBreak: (day: string, rowId: string, a: 'yes' | 'no') => Promise<void>;
  addBreak: (day: string, start: number, end: number) => Promise<void>; // after the fact
  removeBreak: (day: string, start: number) => Promise<void>;
  clearField: (day: string, f: TimeField) => Promise<void>;
  setJobLabel: (day: string, rowId: string, n: number, auto: number) => Promise<void>;
  clearJobLabel: (day: string, rowId: string) => Promise<void>;
  setDayOff: (day: string, note: DayOffNote, half: boolean) => Promise<void>;
  clearDayOff: (day: string) => Promise<void>;
  answerEarly: (day: string, a: 'yes' | 'no') => Promise<void>;
  setNote: (day: string, note: string) => Promise<void>;
  setPayslip: (weekStart: string, hours: number | null) => Promise<void>;
  addPlaceHere: (name: string, kind: PlaceKind) => Promise<boolean>;
  addPlaceAt: (name: string, kind: PlaceKind, lat: number, lon: number) => Promise<void>; // from a pin on the map
  addStop: (day: string, stop: AddedStop) => Promise<void>; // hold on the map
  removeStop: (day: string, arrive: number) => Promise<void>;
  updatePlace: (id: string, patch: Partial<Pick<Place, 'name' | 'kind' | 'radius'>>) => Promise<void>;
  photo: string | null;
  wsAsks: WsAsk[]; // "Were you at L&H Southport?" waiting for an answer
  answerWholesaler: (id: string, yes: boolean) => Promise<void>;
  setPhoto: (uri: string | null) => Promise<void>;
  removePlace: (id: string) => Promise<void>;
  reload: () => Promise<void>; // after a restore: read settings and data again
};

const AppCtx = createContext<Ctx | null>(null);

export const useApp = () => {
  const c = useContext(AppCtx);
  if (!c) throw new Error('useApp outside AppProvider');
  return c;
};

/** Load one day's result. Reloads when anything changes. */
export function useDay(day: string) {
  const { settings, version, now, ready } = useApp();
  const [res, setRes] = useState<DayResult | null>(null);
  const minute = Math.floor(now / 60_000);
  // Already worked out? Draw it now instead of flashing a spinner.
  const hit = ready ? peekDay(settings, day, now, version) : undefined;
  useEffect(() => {
    if (!ready) return;
    let live = true;
    loadDay(settings, day, now, version).then((r) => live && setRes(r));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, version, settings, minute, ready]);
  return hit ?? (res && res.day === day ? res : null);
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [settings, setSettingsState] = useState<Settings>(DEFAULT_SETTINGS);
  const [now, setNow] = useState(Date.now());
  const [version, setVersion] = useState(0);
  const [places, setPlaces] = useState<Place[]>([]);
  const [lastPing, setLastPing] = useState<Ping | null>(null);
  const [photo, setPhotoState] = useState<string | null>(null);
  const [wsAsks, setWsAsks] = useState<WsAsk[]>([]);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const canTrack = Platform.OS !== 'web';

  const bump = useCallback(() => setVersion((v) => v + 1), []);
  const store = useCallback(() => makeStore(settingsRef.current.demo), []);

  const closeAndAsk = useCallback(async () => {
    const s = settingsRef.current;
    const today = await runCloser(s);
    if (today.askEarlyHome) await askEarlyHome(today.day, s.demo);
    const st = makeStore(s.demo);
    setPlaces(await st.getPlaces());
    setWsAsks(await st.getWsPending());
    setLastPing(await st.getLastPing());
    setNow(Date.now());
    bump();
  }, [bump]);

  const load = useCallback(async () => {
    let s = await getSettings();
    if (!canTrack && !s.demo) s = { ...s, demo: true }; // web preview: demo only
    if (canTrack && s.tracking && !s.demo && !(await resumeTracking())) {
      s = { ...s, tracking: false }; // "Always" was taken away in iPhone Settings
      await saveSettings(s);
    }
    settingsRef.current = s;
    applySettings(s);
    setSettingsState(s);
    setPhotoState(await getPhoto());
    await setupNotifications();
    await setWeekReminder(s.weekReminder);
    await applyClockQueue();
    await closeAndAsk();
    setReady(true);
    void autoCloudBackup();
    // Subscription check: Pro follows the App Store (turns off when a subscription lapses).
    // Unknown (offline) leaves it as it was. Does nothing until the store is switched on.
    if (storeAvailable()) {
      void proActive().then(async (active) => {
        if (active === null || active === settingsRef.current.pro) return;
        const next = { ...settingsRef.current, pro: active };
        settingsRef.current = next;
        setSettingsState(next);
        await saveSettings(next);
      });
    }
  }, [canTrack, closeAndAsk]);

  // Start up.
  useEffect(() => {
    void load();
  }, [load]);

  // Tick every minute; re-run the closer when the app comes back to the front.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    const sub = RNAppState.addEventListener('change', (st) => {
      if (st !== 'active') return;
      void applyClockQueue().then(() => closeAndAsk());
      void autoCloudBackup();
    });
    const unlisten = listenForAnswers(() => settingsRef.current.demo, closeAndAsk);
    const unQueue = onClockQueued(() => void applyClockQueue().then((n) => (n ? closeAndAsk() : undefined)));
    return () => {
      unQueue();
      clearInterval(id);
      sub.remove();
      unlisten();
    };
  }, [closeAndAsk]);

  const editOverrides = async (day: string, fn: (o: Overrides) => Overrides) => {
    const st = store();
    await st.saveOverrides(day, fn(await st.getOverrides(day)));
    bump();
  };

  const ctx: Ctx = {
    ready,
    settings,
    now,
    today: dayKey(now),
    version,
    places,
    lastPing,
    canTrack,
    reload: load,

    async updateSettings(patch) {
      const next = { ...settingsRef.current, ...patch };
      let result: StartResult | undefined;
      if (patch.tracking === true) {
        result = await startTracking();
        if (result !== 'ok') next.tracking = false;
        else {
          await requestNotificationPermission();
          await setWeekReminder(next.weekReminder);
        }
      }
      if (patch.tracking === false) await stopTracking();
      if (patch.weekReminder !== undefined) {
        if (patch.weekReminder) await requestNotificationPermission();
        await setWeekReminder(next.weekReminder);
      }
      applySettings(next);
      if ('workWeek' in patch) {
        await setWeekReminder(next.weekReminder); // the pay week's last day may have moved
      }
      settingsRef.current = next;
      setSettingsState(next);
      await saveSettings(next);
      await closeAndAsk();
      return result;
    },

    async clockOn() {
      const t = Date.now();
      await editOverrides(dayKey(t), (o) => clockOnOverrides(o, t));
      await setLongShiftReminder(t);
    },
    async clockOff(autoFinish) {
      const t = Date.now();
      await editOverrides(dayKey(t), (o) => clockOffOverrides(o, t, autoFinish, t));
      await setLongShiftReminder(null);
    },
    async startBreak() {
      const t = Date.now();
      await editOverrides(dayKey(t), (o) => breakStartOverrides(o, t) ?? o);
    },
    async endBreak() {
      const t = Date.now();
      await editOverrides(dayKey(t), (o) => breakEndOverrides(o, t) ?? o);
    },
    answerBreak: (day, rowId, a) => editOverrides(day, (o) => breakAnswerOverrides(o, rowId, a)),
    addStop: (day, stop) => editOverrides(day, (o) => addStopOverrides(o, stop) ?? o),
    removeStop: (day, arrive) => editOverrides(day, (o) => removeStopOverrides(o, arrive)),
    addBreak: (day, start, end) => editOverrides(day, (o) => breakAddOverrides(o, start, end) ?? o),
    removeBreak: (day, start) => editOverrides(day, (o) => breakRemoveOverrides(o, start)),
    setField: (day, f, value, auto) =>
      editOverrides(day, (o) => ({ ...o, [f]: { value, autoAtEdit: auto, at: Date.now() } })),
    clearField: (day, f) =>
      editOverrides(day, (o) => {
        const n = { ...o };
        delete n[f];
        return n;
      }),
    setJobLabel: (day, rowId, n, auto) =>
      editOverrides(day, (o) => ({ ...o, jobLabels: { ...o.jobLabels, [rowId]: { value: n, autoAtEdit: auto, at: Date.now() } } })),
    clearJobLabel: (day, rowId) =>
      editOverrides(day, (o) => {
        const jl = { ...o.jobLabels };
        delete jl[rowId];
        return { ...o, jobLabels: jl };
      }),

    async setDayOff(day, note, half) {
      await store().saveDayOff(day, { note, half, at: Date.now() });
      await closeAndAsk();
    },
    async clearDayOff(day) {
      await store().saveDayOff(day, null);
      bump();
    },
    async setPayslip(weekStart, hours) {
      await store().savePayslip(weekStart, hours);
      bump();
    },

    async setNote(day, note) {
      const st = store();
      const meta = await st.getMeta(day);
      await st.saveMeta(day, { ...meta, note: note.trim() || undefined });
      bump();
    },

    async answerEarly(day, a) {
      await answerEarlyHome(day, settingsRef.current.demo, a);
      await closeAndAsk();
    },

    async addPlaceHere(name, kind) {
      const pos = await currentPosition();
      if (!pos) return false;
      await ctx.addPlaceAt(name, kind, pos.lat, pos.lon);
      return true;
    },
    async addPlaceAt(name, kind, lat, lon) {
      const pos = { lat, lon };
      const st = store();
      const list = await st.getPlaces();
      const radius = kind === 'wholesaler' ? RULES.wholesalerRadiusM : 100;
      const next = [...list, { id: `p${Date.now()}`, name, kind, radius, ...pos }];
      await st.savePlaces(next);
      setPlaces(next);
      if (!settingsRef.current.demo) await refreshFences();
      bump();
    },
    async removePlace(id) {
      const st = store();
      const next = (await st.getPlaces()).filter((p) => p.id !== id);
      await st.savePlaces(next);
      setPlaces(next);
      if (!settingsRef.current.demo) await refreshFences();
      bump();
    },
    async updatePlace(id, patch) {
      const st = store();
      const next = (await st.getPlaces()).map((p) => (p.id === id ? { ...p, ...patch } : p));
      await st.savePlaces(next);
      setPlaces(next);
      if (!settingsRef.current.demo) await refreshFences(); // radius changes move the geofence
      bump();
    },
    photo,
    wsAsks,
    async answerWholesaler(id, yes) {
      const saved = await answerWholesaler(id, yes, settingsRef.current.demo);
      if (saved && !settingsRef.current.demo) await refreshFences();
      await closeAndAsk();
    },
    async setPhoto(uri) {
      setPhotoState(uri);
      await savePhoto(uri);
    },
  };

  return <AppCtx.Provider value={ctx}>{children}</AppCtx.Provider>;
}
