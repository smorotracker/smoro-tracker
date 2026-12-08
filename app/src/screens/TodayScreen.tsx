import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DayView } from '../components/DayView';
import { Logo } from '../components/Logo';
import { fmtDayLong } from '../engine/time';
import { useApp, useDay } from '../state/AppState';
import { colors } from '../theme';

export function TodayScreen() {
  const { today, settings } = useApp();
  const r = useDay(today);

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
      <View style={s.header}>
        <View>
          <Text style={s.date}>{fmtDayLong(today)}</Text>
          <Text style={s.h1}>Today</Text>
        </View>
        <Logo size={44} />
      </View>
      {settings.demo && <Text style={s.demo}>Demo data</Text>}
      {r ? <DayView r={r} isToday /> : <ActivityIndicator style={{ marginTop: 40 }} />}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
  },
  date: { fontSize: 13, fontWeight: '700', color: colors.sub, textTransform: 'uppercase' },
  h1: { fontSize: 34, fontWeight: '800', color: colors.text },
  demo: {
    alignSelf: 'flex-start',
    marginLeft: 20,
    marginTop: -6,
    marginBottom: 10,
    fontSize: 13,
    fontWeight: '700',
    color: colors.amber,
  },
});
