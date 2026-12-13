// Workday (codie, 13 Dec 2026): the map fills the screen and the day slides up over it as a sheet.
// Sheet up = the menu, sheet down = the map. Hold on the map to add a stop.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { AddStopSheet } from '../components/AddStopSheet';
import { DayView } from '../components/DayView';
import { HomeSheet, Snap, snapY } from '../components/HomeSheet';
import { HoursCheckCard } from '../components/HoursCheckCard';
import { tripsFor, useReplay } from '../components/map/shared';
import { WorkdayMap } from '../components/map/WorkdayMap';
import type { LatLon } from '../components/map/workdayShared';
import { WeekCard } from '../components/WeekCard';
import { payWeekStart } from '../engine/time';
import { summariseWeek } from '../engine/week';
import { syncLiveStatus } from '../services/liveStatus';
import { useApp, useDay } from '../state/AppState';
import { useWeek } from '../state/useWeek';
import { colors } from '../theme';

export function TodayScreen({ onOpenWeek, onOpenSettings }: { onOpenWeek?: () => void; onOpenSettings?: () => void }) {
  const { today, settings } = useApp();
  const r = useDay(today);
  const days = useWeek(payWeekStart(today));
  const week = useMemo(() => (days ? summariseWeek(days, today) : null), [days, today]);
  useEffect(() => {
    if (r) void syncLiveStatus(r, week, { demo: settings.demo, inForeground: true });
  }, [r, week, settings.demo]);

  const rows = useMemo(() => r?.rows ?? [], [r]);
  const trips = useMemo(() => tripsFor(r?.rows ?? [], r?.path ?? []), [r]);
  const replay = useReplay(trips);
  const [h, setH] = useState(0);
  const [snap, setSnap] = useState<Snap>('half');
  const [pin, setPin] = useState<LatLon | null>(null);

  // Replay plays on the map: move the sheet out of the way.
  const { playing } = replay;
  useEffect(() => {
    if (playing) setSnap('map');
  }, [playing]);
  const onTouch = useCallback(() => setSnap((s) => (s === 'map' ? s : 'map')), []);
  const onHold = useCallback((p: LatLon) => {
    setPin(p);
    setSnap('map');
  }, []);

  return (
    <View style={s.fill} onLayout={(e) => setH(e.nativeEvent.layout.height)}>
      <WorkdayMap rows={rows} trips={trips} replay={replay} topInset={8} bottomInset={h ? h - snapY(snap, h) : 300} pin={pin} onHold={onHold} onTouch={onTouch} />
      {h > 0 && (
        <HomeSheet height={h} snap={snap} onSnap={setSnap}>
          {settings.demo && <Text style={s.demo}>Demo data</Text>}
          {r ? (
            <DayView
              r={r}
              isToday
              outsideReplay={replay}
              onTurnOn={onOpenSettings}
              afterWork={
                week && days ? (
                  <>
                    <WeekCard w={week} onOpen={onOpenWeek} />
                    <HoursCheckCard days={days} week={week} compact onOpen={onOpenWeek} />
                  </>
                ) : null
              }
            />
          ) : (
            <ActivityIndicator style={{ marginTop: 40 }} color={colors.orange} />
          )}
        </HomeSheet>
      )}
      {r && <AddStopSheet r={r} pin={pin} onClose={() => setPin(null)} />}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.mapLand },
  demo: { marginLeft: 22, marginBottom: 6, fontSize: 13, fontWeight: '700', color: colors.amber },
});
