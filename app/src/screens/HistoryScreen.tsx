import { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DayView } from '../components/DayView';
import { Sheet } from '../components/Sheet';
import { TAB_BAR_SPACE } from '../components/TabBar';
import { Card, Pill, SectionTitle } from '../components/ui';
import { pay } from '../engine/day';
import { RULES } from '../engine/rules';
import { addDays, DAY_SHORT, dateNum, fmtDayLong, fmtDayShort, fmtMins, fmtTime, payWeekStart, weekday } from '../engine/time';
import { DayResult } from '../engine/types';
import { loadDay } from '../services/days';
import { useApp } from '../state/AppState';
import { colors } from '../theme';

// One Thu–Wed pay week at a time, no limit either way.
// Swipe left = last week. Swipe right = next week (Codie's directions).

export function HistoryScreen() {
  const { today, settings, version, now, ready } = useApp();
  const [offset, setOffset] = useState(0); // 0 = this week
  const [days, setDays] = useState<DayResult[] | null>(null);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [slide] = useState(() => new Animated.Value(0));

  const start = addDays(payWeekStart(today), offset * 7);
  const week = Array.from({ length: 7 }, (_, i) => addDays(start, i));

  useEffect(() => {
    if (!ready) return;
    let live = true;
    Promise.all(week.map((d) => loadDay(settings, d, now))).then((r) => live && setDays(r));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start, settings, version, ready]);

  // The open day always shows the latest data (after edits).
  const openDay = (openKey && days?.find((d) => d.day === openKey)) || null;

  // Swipe and arrows share one stable function (only uses stable values).
  const [go] = useState(() => (d: number) => {
    slide.setValue(d < 0 ? -60 : 60);
    setOffset((o) => o + d);
    Animated.spring(slide, { toValue: 0, useNativeDriver: true, speed: 20, bounciness: 4 }).start();
  });

  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 20 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderRelease: (_, g) => {
        if (g.dx < -50) go(-1); // swipe left = last week
        else if (g.dx > 50) go(1); // swipe right = next week
      },
    }),
  );

  const worked = (days ?? []).filter((d) => d.shift && d.day <= today);
  const totalMins = worked.reduce((a, d) => a + d.paidMins, 0);
  const otMins = worked.reduce((a, d) => a + d.overtimeMins, 0);
  const weekPay = worked.reduce((a, d) => a + pay(d.paidMins).pay, 0);
  const future = start > today;
  const label = offset === 0 ? 'This week' : offset === -1 ? 'Last week' : offset === 1 ? 'Next week' : '';

  return (
    <View style={{ flex: 1 }} {...pan.panHandlers}>
      <ScrollView contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE }}>
        <View style={s.header}>
          <Text style={s.h1}>History</Text>
        </View>

        <View style={s.weekNav}>
          <Pressable onPress={() => go(-1)} hitSlop={12} style={s.arrow} accessibilityLabel="Last week">
            <Text style={s.arrowText}>‹</Text>
          </Pressable>
          <View style={{ alignItems: 'center' }}>
            <Text style={s.weekLabel}>
              {fmtDayShort(start)} – {fmtDayShort(addDays(start, 6))}
            </Text>
            <Text style={s.small}>{label || ' '}</Text>
          </View>
          <Pressable onPress={() => go(1)} hitSlop={12} style={s.arrow} accessibilityLabel="Next week">
            <Text style={s.arrowText}>›</Text>
          </Pressable>
        </View>

        <Animated.View style={{ transform: [{ translateX: slide }] }}>
          {!days ? (
            <ActivityIndicator style={{ marginTop: 40 }} />
          ) : (
            <>
              <Card>
                <View style={{ flexDirection: 'row' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.big}>{future ? '—' : fmtMins(totalMins)}</Text>
                    <Text style={s.small}>Hours</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.big}>{future ? '—' : fmtMins(otMins)}</Text>
                    <Text style={s.small}>Overtime</Text>
                  </View>
                </View>
                {!future && (
                  <View style={s.payRow}>
                    <Text style={s.payValue}>${weekPay.toFixed(2)}</Text>
                    <Pill text="Estimate" tone="grey" />
                  </View>
                )}
                {!future && totalMins > 0 && (
                  <View style={s.split}>
                    <SplitRow label="Ordinary" hours={(totalMins - otMins) / 60} rate={RULES.ordinaryRate} />
                    <SplitRow label="Overtime" hours={otMins / 60} rate={RULES.overtimeRate} />
                  </View>
                )}
              </Card>

              <SectionTitle>Days</SectionTitle>
              <Card style={{ paddingVertical: 4 }}>
                {days.map((d, i) => (
                  <DayRow
                    key={d.day}
                    d={d}
                    isToday={d.day === today}
                    isFuture={d.day > today}
                    last={i === days.length - 1}
                    onPress={() => d.day <= today && setOpenKey(d.day)}
                  />
                ))}
              </Card>
              <Text style={s.hint}>Swipe to change week</Text>
            </>
          )}
        </Animated.View>
      </ScrollView>

      <Sheet visible={!!openDay} title={openDay ? fmtDayLong(openDay.day) : ''} onClose={() => setOpenKey(null)}>
        {openDay && <DayView r={openDay} isToday={openDay.day === today} showDayOff />}
      </Sheet>
    </View>
  );
}

/** "Ordinary  36.40h × $17.97  $654.11" (from the Muse tracker). */
function SplitRow({ label, hours, rate }: { label: string; hours: number; rate: number }) {
  return (
    <View style={s.splitRow}>
      <Text style={[s.small, { flex: 1 }]}>{label}</Text>
      <Text style={s.splitCalc}>
        {hours.toFixed(2)}h × ${rate}
      </Text>
      <Text style={s.splitPay}>${(hours * rate).toFixed(2)}</Text>
    </View>
  );
}

function DayRow({ d, isToday, isFuture, last, onPress }: { d: DayResult; isToday: boolean; isFuture: boolean; last: boolean; onPress: () => void }) {
  const wd = weekday(d.day);
  const weekend = wd === 0 || wd === 6;
  const dim = weekend || isFuture;
  const sh = d.shift;
  let sub = '';
  if (sh) sub = `${fmtTime(sh.start.final)} – ${sh.finish.final === null ? 'now' : fmtTime(sh.finish.final)}`;
  else if (d.holiday) sub = d.holiday;
  else if (weekend) sub = 'Weekend';

  const edited =
    sh && (sh.start.source === 'codie' || sh.finish.source === 'codie' || sh.lunchMins.source === 'codie' || d.rows.some((r) => r.labelEdited));

  return (
    <Pressable onPress={onPress} style={[s.row, !last && s.divider]}>
      <View style={s.dateBox}>
        <Text style={[s.dayName, dim && { color: colors.sub }]}>{DAY_SHORT[wd]}</Text>
        <Text style={[s.dayNum, dim && { color: colors.sub }]}>{dateNum(d.day)}</Text>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        {sub ? <Text style={s.times}>{sub}</Text> : null}
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          {isToday && <Pill text="Today" tone="green" />}
          {(sh?.finishEstimated || sh?.homeLate) && <Pill text="Check" tone="amber" />}
          {edited && <Pill text="edited" tone="grey" />}
          {sh && d.holiday && <Pill text={d.holiday} tone="grey" />}
        </View>
      </View>
      {sh && !isFuture ? (
        <Text style={s.hours}>{fmtMins(d.paidMins)}</Text>
      ) : d.dayOff ? (
        <Pill text={d.dayOff.note} tone="accent" />
      ) : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 6 },
  h1: { fontSize: 34, fontWeight: '800', color: colors.text },
  weekNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 16, marginBottom: 12 },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontSize: 36, color: colors.accent, fontWeight: '600', marginTop: -4 },
  weekLabel: { fontSize: 20, fontWeight: '800', color: colors.text },
  small: { fontSize: 14, color: colors.sub },
  big: { fontSize: 32, fontWeight: '800', color: colors.text },
  payRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  payValue: { fontSize: 22, fontWeight: '800', color: colors.text },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 14 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  dateBox: { width: 44, alignItems: 'center' },
  dayName: { fontSize: 13, fontWeight: '700', color: colors.accent, textTransform: 'uppercase' },
  dayNum: { fontSize: 22, fontWeight: '800', color: colors.text },
  times: { fontSize: 16, fontWeight: '600', color: colors.text },
  hours: { fontSize: 18, fontWeight: '800', color: colors.text },
  hint: { fontSize: 14, color: colors.sub, textAlign: 'center', marginTop: 4 },
  split: { marginTop: 14, backgroundColor: colors.raised, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 },
  splitRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4, gap: 8 },
  splitCalc: { fontSize: 14, color: colors.sub },
  splitPay: { fontSize: 16, fontWeight: '800', color: colors.text, minWidth: 74, textAlign: 'right' },
});
