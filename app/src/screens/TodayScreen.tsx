import { ActivityIndicator, ScrollView, StyleSheet, Text } from 'react-native';
import { DayView } from '../components/DayView';
import { TAB_BAR_SPACE } from '../components/TabBar';
import { useApp, useDay } from '../state/AppState';
import { colors } from '../theme';

export function TodayScreen() {
  const { today, settings } = useApp();
  const r = useDay(today);

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE }} style={{ backgroundColor: colors.bg }}>
      {settings.demo && <Text style={s.demo}>Demo data</Text>}
      {r ? <DayView r={r} isToday /> : <ActivityIndicator style={{ marginTop: 40 }} color={colors.orange} />}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  demo: { marginLeft: 22, marginBottom: 6, fontSize: 13, fontWeight: '700', color: colors.amber },
});
