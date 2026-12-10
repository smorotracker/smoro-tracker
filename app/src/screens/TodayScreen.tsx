import { useEffect, useMemo } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text } from 'react-native';
import { DayView } from '../components/DayView';
import { TAB_BAR_SPACE } from '../components/TabBar';
import { WeekCard } from '../components/WeekCard';
import { HoursCheckCard } from '../components/HoursCheckCard';
import { payWeekStart } from '../engine/time';
import { summariseWeek } from '../engine/week';
import { useApp, useDay } from '../state/AppState';
import { useWeek } from '../state/useWeek';
import { colors } from '../theme';
import { syncLiveStatus } from '../services/liveStatus';

export function TodayScreen({ onOpenWeek, onOpenSettings }: { onOpenWeek?: () => void; onOpenSettings?: () => void }) {
  const { today, settings } = useApp();
  const r = useDay(today);
  const days = useWeek(payWeekStart(today));
  const week = useMemo(() => (days ? summariseWeek(days, today) : null), [days, today]);
  useEffect(() => {
    if (r) void syncLiveStatus(r, week, { demo: settings.demo, inForeground: true });
  }, [r, week, settings.demo]);

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE, paddingTop: settings.demo ? 0 : 12 }} style={{ backgroundColor: colors.bg }}>
      {settings.demo && <Text style={s.demo}>Demo data</Text>}
      {r ? (
        <DayView r={r} isToday onTurnOn={onOpenSettings} afterWork={week && days ? (
            <>
              <WeekCard w={week} onOpen={onOpenWeek} />
              <HoursCheckCard days={days} week={week} compact onOpen={onOpenWeek} />
            </>
          ) : null} />
      ) : (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.orange} />
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  demo: { marginLeft: 22, marginBottom: 6, fontSize: 13, fontWeight: '700', color: colors.amber },
});
