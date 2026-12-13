// Workday: the day, in the sheet over the map (see MapShell).
import { useEffect, useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import { DayView } from '../components/DayView';
import { HoursCheckCard } from '../components/HoursCheckCard';
import { useMapReplay } from '../components/MapShell';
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
  const replay = useMapReplay();
  useEffect(() => {
    if (r) void syncLiveStatus(r, week, { demo: settings.demo, inForeground: true });
  }, [r, week, settings.demo]);

  return (
    <>
      {settings.demo && <Text style={s.demo}>Demo data</Text>}
      {r ? (
        <DayView
          r={r}
          isToday
          outsideReplay={replay ?? undefined}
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
    </>
  );
}

const s = StyleSheet.create({
  demo: { marginLeft: 22, marginBottom: 6, fontSize: 13, fontWeight: '700', color: colors.amber },
});
