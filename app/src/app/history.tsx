import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Animated, Dimensions, PanResponder, ScrollView, StyleSheet, Text, View } from 'react-native';
import { localDate, payByWeek, payWeekStart, startOfLocalDay, type DayResult } from '../engine';
import { loadDay } from '../data/loadDay';
import { QLD_HOLIDAYS } from '../data/qldHolidays';
import { loadSettings, type AppSettings } from '../storage/events';
import { dayLabel, GREY, hm, hours, INK, money, MUTED, ORANGE } from '../ui/format';

const DAY_MS = 86400000;
const WIDTH = Dimensions.get('window').width;

function weekDates(start: string): string[] {
  const t = startOfLocalDay(start);
  return Array.from({ length: 7 }, (_, i) => localDate(t + i * DAY_MS + 12 * 3600000));
}

function shiftWeek(start: string, weeks: number): string {
  return localDate(startOfLocalDay(start) + weeks * 7 * DAY_MS + 12 * 3600000);
}

export default function History() {
  const today = localDate(Date.now());
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [weekStart, setWeekStart] = useState<string | null>(null);
  const [days, setDays] = useState<DayResult[]>([]);
  const slide = useRef(new Animated.Value(0)).current;
  const weekRef = useRef<string | null>(null);

  const load = useCallback(async (start: string) => {
    const results = await Promise.all(weekDates(start).map((d) => loadDay(d).then((r) => r.day)));
    setDays(results);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSettings().then((s) => {
        setSettings(s);
        const start = weekRef.current ?? payWeekStart(today, s.payWeekStartsOn);
        weekRef.current = start;
        setWeekStart(start);
        load(start);
      });
    }, [today, load]),
  );

  // Swipe left = last week, swipe right = next week (codie's directions). Uncapped both ways.
  const go = useCallback(
    (dir: -1 | 1) => {
      if (!weekStart) return;
      const next = shiftWeek(weekStart, dir);
      const out = dir === -1 ? -WIDTH : WIDTH;
      Animated.timing(slide, { toValue: out, duration: 160, useNativeDriver: true }).start(() => {
        weekRef.current = next;
        setWeekStart(next);
        load(next).then(() => {
          slide.setValue(-out);
          Animated.timing(slide, { toValue: 0, duration: 180, useNativeDriver: true }).start();
        });
      });
    },
    [weekStart, load, slide],
  );

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 20 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_, g) => {
          if (g.dx < -60) go(-1);
          else if (g.dx > 60) go(1);
        },
      }),
    [go],
  );

  if (!settings || !weekStart) return null;
  const dates = weekDates(weekStart);
  const isFutureWeek = dates[0] > today;
  const [pay] = isFutureWeek ? [] : payByWeek(days, settings);

  return (
    <View style={styles.page} {...pan.panHandlers}>
      <Animated.View style={{ flex: 1, transform: [{ translateX: slide }] }}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.title}>
            {dayLabel(dates[0])} – {dayLabel(dates[6])}
          </Text>
          {pay && (
            <View style={styles.totals}>
              <Text style={styles.total}>{hours(pay.ordinaryHours * 60)} h</Text>
              {pay.overtimeHours > 0 && <Text style={styles.total}>{hours(pay.overtimeHours * 60)} h OT</Text>}
              <Text style={styles.estimate}>Estimate {money(pay.estimate)}</Text>
            </View>
          )}
          {dates.map((date, i) => {
            const d = days[i];
            const holiday = settings.showHolidays ? QLD_HOLIDAYS[date] : undefined;
            const future = date > today;
            return (
              <View key={date} style={[styles.day, date === today && styles.today]}>
                <View>
                  <Text style={styles.dayName}>{dayLabel(date)}</Text>
                  {holiday && <Text style={styles.holiday}>{holiday}</Text>}
                </View>
                {!future && d && d.start.final !== null ? (
                  <View style={styles.right}>
                    <Text style={styles.times}>
                      {hm(d.start.final)} – {hm(d.finish.final)}
                    </Text>
                    <Text style={styles.paid}>
                      {hours(d.paidMinutes)} h{d.needsVerifying ? ' · check' : ''}
                    </Text>
                  </View>
                ) : !future && d?.status === 'dayOff' ? (
                  <Text style={styles.paid}>{d.dayOff?.note ?? 'Day off'}</Text>
                ) : null}
              </View>
            );
          })}
          <Text style={styles.hint}>Swipe left for last week, right for next week</Text>
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 16, gap: 10 },
  title: { fontSize: 22, fontWeight: '800', color: INK },
  totals: { flexDirection: 'row', gap: 12, alignItems: 'baseline', marginBottom: 6 },
  total: { fontSize: 20, fontWeight: '800', color: INK },
  estimate: { fontSize: 16, color: MUTED },
  day: { flexDirection: 'row', justifyContent: 'space-between', padding: 14, borderRadius: 12, backgroundColor: GREY },
  today: { borderWidth: 2, borderColor: ORANGE },
  dayName: { fontSize: 17, fontWeight: '700', color: INK },
  holiday: { fontSize: 14, color: ORANGE, fontWeight: '600' },
  right: { alignItems: 'flex-end' },
  times: { fontSize: 17, color: INK },
  paid: { fontSize: 15, color: MUTED },
  hint: { fontSize: 13, color: MUTED, textAlign: 'center', marginTop: 8 },
});
