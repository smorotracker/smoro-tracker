// One map behind every tab (codie, 13 Dec 2026, from a screen recording of the app they like):
// Workday, History and Locations are all sheets over the same map. Switching tabs swaps the sheet,
// the map stays put. Sheet up = the menu, sheet down = the map. Hold on the map to add a stop.
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useApp, useDay } from '../state/AppState';
import { colors } from '../theme';
import { AddStopSheet } from './AddStopSheet';
import { PanelHost, PanelHostCtx, PanelView } from './Sheet';
import { HomeSheet, Snap, snapY } from './HomeSheet';
import { tripsFor, useReplay } from './map/shared';
import { MapStatus } from './map/MapStatus';
import { WorkdayMap } from './map/WorkdayMap';
import { mapContent, type LatLon } from './map/workdayShared';

const TOP = 100; // room for the tracking status at the top of the map

type Shell = {
  replay: ReturnType<typeof useReplay> | null;
  focusOn: (p: LatLon) => void; // glide the map to a place
  setMapDay: (day: string | null) => void; // a History day is open: the map shows that day
};
const ShellCtx = createContext<Shell>({ replay: null, focusOn: () => {}, setMapDay: () => {} });
/** The map's replay, so a day's route list can jump the replay to a stop. */
export const useMapReplay = () => useContext(ShellCtx).replay;
/** Glide the map to a place (tap a location). Does nothing outside the map tabs. */
export const useFocusOn = () => useContext(ShellCtx).focusOn;
/** Show this day on the map while it's open (History). */
export const useShowDayOnMap = (day: string) => {
  const { setMapDay } = useContext(ShellCtx);
  useEffect(() => {
    setMapDay(day);
    return () => setMapDay(null);
  }, [day, setMapDay]);
};

export function MapShell({ tab, children }: { tab: string; children: ReactNode }) {
  const { today, places } = useApp();
  const r = useDay(today);
  const [mapDay, setMapDay] = useState<string | null>(null);
  const shownDay = useDay(mapDay ?? today);
  const shown = mapDay ? shownDay : r;
  const content = useMemo(() => mapContent(shown, places, !!mapDay), [shown, places, mapDay]);
  const rows = content.rows;
  const trips = useMemo(() => (content.rows.length ? tripsFor(content.rows, shown?.path ?? []) : []), [content.rows, shown]);
  const [focus, setFocus] = useState<(LatLon & { n: number }) | null>(null);
  const focusOn = useCallback((p: LatLon) => setFocus((f) => ({ ...p, n: (f?.n ?? 0) + 1 })), []);
  const replay = useReplay(trips);
  const [h, setH] = useState(0);
  const [snap, setSnap] = useState<Snap>('half');
  const [pin, setPin] = useState<LatLon | null>(null);

  // A new tab: bring its sheet up if it was down out of the way.
  useEffect(() => {
    setSnap((s) => (s === 'map' ? 'half' : s));
  }, [tab]);
  // A different day on the map: any replay of the old one stops.
  const stopReplay = useRef(replay.stop);
  stopReplay.current = replay.stop;
  useEffect(() => stopReplay.current(), [mapDay]);
  // Replay plays on the map: move the sheet out of the way.
  const { playing } = replay;
  useEffect(() => {
    if (playing) setSnap('map');
  }, [playing]);
  const onTouch = useCallback(() => setSnap('map'), []);
  const onHold = useCallback((p: LatLon) => {
    setPin(p);
    setSnap('map');
  }, []);
  const ctx = useMemo(() => ({ replay, focusOn, setMapDay }), [replay, focusOn]);
  // Buttons open their pages inside the sheet, not as pop-ups (codie, 13 Dec 2026).
  const [panelOpen, setPanelOpen] = useState(false);
  const host = useMemo(() => new PanelHost(setPanelOpen), []);
  useEffect(() => {
    if (panelOpen) setSnap((s) => (s === 'map' ? 'half' : s));
  }, [panelOpen]);

  return (
    <ShellCtx.Provider value={ctx}>
      <PanelHostCtx.Provider value={host}>
      <View style={s.fill} onLayout={(e) => setH(e.nativeEvent.layout.height)}>
        <WorkdayMap
          rows={rows}
          places={content.places}
          focus={focus}
          trips={trips}
          replay={replay}
          topInset={TOP}
          bottomInset={h ? h - snapY(snap, h) : 300}
          pin={pin}
          onHold={onHold}
          onTouch={onTouch}
        />
        <MapStatus r={r} />
        {h > 0 && (
          <HomeSheet key={tab} height={h} snap={snap} onSnap={setSnap} panel={<PanelView host={host} />} panelOpen={panelOpen}>
            {children}
          </HomeSheet>
        )}
        {r && <AddStopSheet r={r} pin={pin} onClose={() => setPin(null)} />}
      </View>
      </PanelHostCtx.Provider>
    </ShellCtx.Provider>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.mapLand },
});
