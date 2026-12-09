import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState as RNAppState, Platform } from 'react-native';
import { RULES } from '../engine/rules';
import { dayKey } from '../engine/time';
import { DayOffNote, DayResult, EarlyStart, Overrides, Ping, Place, PlaceKind } from '../engine/types';
import { loadDay, placesFor, runCloser } from '../services/days';
import { answerEarlyHome, askEarlyHome, listenForAnswers, requestNotificationPermission, setupNotifications } from '../services/notify';
import { getSettings, makeStore, saveSettings, Settings } from '../services/store';
import { currentPosition, findAddress, refreshFences, StartResult, startTracking, stopTracking } from '../services/tracking';

type TimeField = 'start' | 'finish' | 'lunchMins';
export type AddResult = 'ok' | 'no-location' | 'not-found';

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
  clearField: (day: string, f: TimeField) => Promise<void>;
  setJobLabel: (day: string, rowId: string, n: number, auto: number) => Promise<void>;
  clearJobLabel: (day: string, rowId: string) => Promise<void>;
  setDayOff: (day: string, note: DayOffNote, half: boolean) => Promise<void>;
  clearDayOff: (day: string) => Promise<void>;
  answerEarly: (day: string, a: 'yes' | 'no') => Promise<void>;
  /** where: 'here' = current spot, or a typed address. */
  addPlace: (name: string, kind: PlaceKind, where: 'here' | { address: string }) => Promise<AddResult>;
  removePlace: (id: string) => Promise<void>;
  keepPlace: (id: string) => Promise<void>;
  pendingCount: number;
  /** "Start earlier?": use this stop as the start. Undo puts the auto start back. */
  startHere: (day: string, e: EarlyStart, auto: number | null) => Promise<void>;
  undoStart: (day: string) => Promise<void>;
  brands: string[];
  addBrand: (name: string) => Promise<'ok' | 'empty' | 'have'>;
  removeBrand: (name: string) => Promise<void>;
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
  useEffect(() => {
    if (!ready) return;
    let live = true;
    loadDay(settings, day, now).then((r) => live && setRes(r));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, version, settings, minute, ready]);
  return res;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [settings, setSettingsState] = useState<Settings>({ tracking: false, holidays: true, demo: true });
  const [now, setNow] = useState(() => Date.now());
  const [version, setVersion] = useState(0);
  const [places, setPlaces] = useState<Place[]>([]);
  const [lastPing, setLastPing] = useState<Ping | null>(null);
  const [brands, setBrands] = useState<string[]>([]);
  const settingsRef = useRef(settings); // kept in step wherever settings change
  const canTrack = Platform.OS !== 'web';

  const bump = useCallback(() => setVersion((v) => v + 1), []);
  const store = useCallback(() => makeStore(settingsRef.current.demo), []);

  const closeAndAsk = useCallback(async () => {
    const s = settingsRef.current;
    const today = await runCloser(s);
    if (today.askEarlyHome) await askEarlyHome(today.day, s.demo);
    const st = makeStore(s.demo);
    setPlaces(await placesFor(s.demo));
    setLastPing(await st.getLastPing());
    setBrands(await st.getBrands());
    setNow(Date.now());
    bump();
  }, [bump]);

  // Start up.
  useEffect(() => {
    (async () => {
      let s = await getSettings();
      if (!canTrack && !s.demo) s = { ...s, demo: true }; // web preview: demo only
      settingsRef.current = s;
      setSettingsState(s);
      await setupNotifications();
      await closeAndAsk();
      setReady(true);
    })();
  }, [canTrack, closeAndAsk]);

  // Tick every minute; re-run the closer when the app comes back to the front.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    const sub = RNAppState.addEventListener('change', (st) => st === 'active' && closeAndAsk());
    const unlisten = listenForAnswers(() => settingsRef.current.demo, closeAndAsk);
    return () => {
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

    async updateSettings(patch) {
      const next = { ...settingsRef.current, ...patch };
      let result: StartResult | undefined;
      if (patch.tracking === true) {
        result = await startTracking();
        if (result !== 'ok') next.tracking = false;
        else await requestNotificationPermission();
      }
      if (patch.tracking === false) await stopTracking();
      settingsRef.current = next;
      setSettingsState(next);
      await saveSettings(next);
      await closeAndAsk();
      return result;
    },

    setField: (day, f, value, auto) =>
      editOverrides(day, (o) => ({ ...o, [f]: { value, autoAtEdit: auto, at: Date.now() } })),
    clearField: (day, f) =>
      editOverrides(day, (o) => {
        const n = { ...o };
        delete n[f];
        if (f === 'start') delete n.startFrom;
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
    async answerEarly(day, a) {
      await answerEarlyHome(day, settingsRef.current.demo, a);
      await closeAndAsk();
    },

    async addPlace(name, kind, where) {
      const demo = settingsRef.current.demo;
      let pos: { lat: number; lon: number } | null;
      let address: string | undefined;
      if (where === 'here') {
        pos = await currentPosition();
        // Web preview has no GPS: use a sample spot so the screen can be tried.
        if (!pos && demo && !canTrack) pos = { lat: -27.47 + Math.random() * 0.05, lon: 153.02 + Math.random() * 0.05 };
        if (!pos) return 'no-location';
      } else {
        address = where.address.trim();
        pos = await findAddress(address);
        if (!pos && demo && !canTrack) pos = { lat: -27.47 + Math.random() * 0.05, lon: 153.02 + Math.random() * 0.05 };
        if (!pos) return 'not-found';
      }
      const st = store();
      const radius = kind === 'wholesaler' ? RULES.wholesalerRadiusM : 100;
      const next = [...(await st.getPlaces()), { id: `p${Date.now()}`, name, kind, radius, address, ...pos }];
      await st.savePlaces(next);
      setPlaces(next);
      if (!demo) await refreshFences();
      bump();
      return 'ok';
    },
    async removePlace(id) {
      const st = store();
      const list = await st.getPlaces();
      const gone = list.find((p) => p.id === id);
      const next = list.filter((p) => p.id !== id);
      await st.savePlaces(next);
      // Never auto-save this spot again.
      if (gone) await st.saveChecked([...(await st.getChecked()), { lat: gone.lat, lon: gone.lon }]);
      setPlaces(next);
      if (!settingsRef.current.demo) await refreshFences();
      bump();
    },
    async keepPlace(id) {
      const st = store();
      const next = (await st.getPlaces()).map((p) => (p.id === id ? { ...p, pending: false } : p));
      await st.savePlaces(next);
      setPlaces(next);
      bump();
    },
    pendingCount: places.filter((p) => p.pending).length,

    startHere: (day, e, auto) =>
      editOverrides(day, (o) => ({ ...o, start: { value: e.arrive, autoAtEdit: auto ?? e.arrive, at: Date.now() }, startFrom: e.id })),
    undoStart: (day) =>
      editOverrides(day, (o) => {
        const n = { ...o };
        delete n.start;
        delete n.startFrom;
        return n;
      }),

    brands,
    async addBrand(name) {
      const clean = name.trim();
      if (!clean) return 'empty';
      if (brands.some((b) => b.toLowerCase() === clean.toLowerCase())) return 'have';
      const next = [...brands, clean];
      await store().saveBrands(next);
      setBrands(next);
      return 'ok';
    },
    async removeBrand(name) {
      const next = brands.filter((b) => b !== name);
      await store().saveBrands(next);
      setBrands(next);
    },
  };

  return <AppCtx.Provider value={ctx}>{children}</AppCtx.Provider>;
}
