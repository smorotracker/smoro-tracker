import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DayOffSheet } from '../components/DayOffSheet';
import { DayView } from '../components/DayView';
import { Logo } from '../components/Logo';
import { TAB_BAR_SPACE } from '../components/TabBar';
import { Button } from '../components/ui';
import { dateNum, DAY_LONG, monthIdx, MONTH_SHORT, weekday } from '../engine/time';
import { useApp, useDay } from '../state/AppState';
import { colors } from '../theme';

export function TodayScreen() {
  const { today, settings } = useApp();
  const r = useDay(today);
  const [offOpen, setOffOpen] = useState(false);
  const title = `${dateNum(today)} ${MONTH_SHORT[monthIdx(today)]}`;

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE }}>
      <View style={s.top}>
        <Logo size={46} />
      </View>
      <View style={s.header}>
        <View style={{ flex: 1 }}>
          <Text style={s.wd}>{DAY_LONG[weekday(today)]}</Text>
          <Text style={s.h1} numberOfLines={1}>
            {title}
          </Text>
        </View>
        <Button title={r?.dayOff ? r.dayOff.note : 'Day off'} kind="secondary" small onPress={() => setOffOpen(true)} />
      </View>
      {settings.demo && <Text style={s.demo}>Demo data</Text>}
      {r ? <DayView r={r} isToday /> : <ActivityIndicator style={{ marginTop: 40 }} color={colors.accent} />}
      {r && <DayOffSheet r={r} visible={offOpen} onClose={() => setOffOpen(false)} />}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  top: { alignItems: 'center', paddingTop: 8, paddingBottom: 18 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 20,
    paddingBottom: 18,
  },
  wd: { fontSize: 17, fontWeight: '700', color: colors.sub },
  h1: { fontSize: 34, fontWeight: '900', color: colors.text, letterSpacing: -0.5 },
  demo: { marginLeft: 22, marginTop: -8, marginBottom: 12, fontSize: 14, fontWeight: '700', color: colors.amber },
});
