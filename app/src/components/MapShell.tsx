// One map behind every tab (codie, 13 Dec 2026, from a screen recording of the app they like):
// Workday, History and Locations are all sheets over the same map. Switching tabs swaps the sheet,
// the map stays put. Sheet up = the menu, sheet down = the map. Hold on the map to add a stop.
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useApp, useDay } from '../state/AppState';
import { colors } from '../theme';
import { AddStopSheet } from './AddStopSheet';
import { HomeSheet, Snap, snapY } from './HomeSheet';
import { tripsFor, useReplay } from './map/shared';
import { MapStatus } from './map/MapStatus';
import { WorkdayMap } from './map/WorkdayMap';
import type { LatLon } from './map/workdayShared';

const TOP = 100; // room for the tracking status at the top of the map

type Shell = { replay: ReturnType<typeof useReplay> | null };
const ShellCtx = createContext<Shell>({ replay: null });
/** Today's replay, so the Workday sheet's route list can jump the map's replay to a stop. */
export const useMapReplay = () => useContext(ShellCtx).replay;

export function MapShell({ tab, children }: { tab: string; children: ReactNode }) {
  const { today, places } = useApp();
  const r = useDay(today);
  const rows = useMemo(() => r?.rows ?? [], [r]);
  const trips = useMemo(() => tripsFor(r?.rows ?? [], r?.path ?? []), [r]);
  const replay = useReplay(trips);
  const [h, setH] = useState(0);
  const [snap, setSnap] = useState<Snap>('half');
  const [pin, setPin] = useState<LatLon | null>(null);

  // A new tab: bring its sheet up if it was down out of the way.
  useEffect(() => {
    setSnap((s) => (s === 'map' ? 'half' : s));
  }, [tab]);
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
  const ctx = useMemo(() => ({ replay }), [replay]);

  return (
    <ShellCtx.Provider value={ctx}>
      <View style={s.fill} onLayout={(e) => setH(e.nativeEvent.layout.height)}>
        <WorkdayMap
          rows={rows}
          places={places}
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
          <HomeSheet key={tab} height={h} snap={snap} onSnap={setSnap}>
            {children}
          </HomeSheet>
        )}
        {r && <AddStopSheet r={r} pin={pin} onClose={() => setPin(null)} />}
      </View>
    </ShellCtx.Provider>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.mapLand },
});
