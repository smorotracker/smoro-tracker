import { useRef, useState } from 'react';
import { PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card, Pill, SectionTitle } from '../components/ui';
import { Day, fmtH, money, OT_AFTER_HOURS, payFor, weeks } from '../data';
import { colors } from '../theme';

// One Thu–Wed pay week at a time.
// Swipe left = last week. Swipe right = next week.
export function HistoryScreen() {
  const [idx, setIdx] = useState(1); // this week
  const idxRef = useRef(idx);
  idxRef.current = idx;

  const go = (d: number) => setIdx((i) => Math.min(weeks.length - 1, Math.max(0, i + d)));

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 20 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderRelease: (_, g) => {
        if (g.dx < -50) go(-1); // swipe left = last week
        if (g.dx > 50) go(1); // swipe right = next week
      },
    }),
  ).current;

  const week = weeks[idx];
  const worked = week.days.filter((d) => d.hours);
  const total = worked.reduce((a, d) => a + (d.hours ?? 0), 0);
  const ot = worked.reduce((a, d) => a + Math.max(0, (d.hours ?? 0) - OT_AFTER_HOURS), 0);
  const pay = worked.reduce((a, d) => a + payFor(d.hours ?? 0), 0);
  const future = week.days.every((d) => d.future);

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 24 }} {...pan.panHandlers}>
      <View style={s.header}>
        <Text style={s.h1}>History</Text>
      </View>

      <View style={s.weekNav}>
        <Pressable onPress={() => go(-1)} hitSlop={12} style={s.arrow}>
          <Text style={[s.arrowText, idx === 0 && { opacity: 0.25 }]}>‹</Text>
        </Pressable>
        <View style={{ alignItems: 'center' }}>
          <Text style={s.weekLabel}>{week.label}</Text>
          <Text style={s.small}>{idx === 1 ? 'This week' : idx === 0 ? 'Last week' : 'Next week'}</Text>
        </View>
        <Pressable onPress={() => go(1)} hitSlop={12} style={s.arrow}>
          <Text style={[s.arrowText, idx === weeks.length - 1 && { opacity: 0.25 }]}>›</Text>
        </Pressable>
      </View>

      <Card>
        <View style={s.totals}>
          <View style={{ flex: 1 }}>
            <Text style={s.big}>{future ? '—' : fmtH(total)}</Text>
            <Text style={s.small}>Hours</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.big}>{future ? '—' : fmtH(ot)}</Text>
            <Text style={s.small}>Overtime</Text>
          </View>
        </View>
        {!future && (
          <View style={s.payRow}>
            <Text style={s.payValue}>{money(pay)}</Text>
            <Pill text="Estimate" tone="grey" />
          </View>
        )}
      </Card>

      <SectionTitle>Days</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {week.days.map((d, i) => (
          <DayRow key={`${d.day}${d.date}`} d={d} last={i === week.days.length - 1} />
        ))}
      </Card>
      <Text style={s.hint}>Swipe to change week</Text>
    </ScrollView>
  );
}

function DayRow({ d, last }: { d: Day; last: boolean }) {
  const dim = d.weekend || d.future;
  let right = null;
  if (d.hours) right = <Text style={s.hours}>{fmtH(d.hours)}</Text>;
  else if (d.note) right = <Pill text={d.note} tone="orange" />;

  let sub = '';
  if (d.start) sub = `${d.start} – ${d.finish ?? 'now'}`;
  else if (d.weekend) sub = 'Weekend';
  else if (d.future) sub = '';

  return (
    <View style={[s.row, !last && s.divider, d.today && s.todayRow]}>
      <View style={s.dateBox}>
        <Text style={[s.dayName, dim && { color: colors.sub }]}>{d.day}</Text>
        <Text style={[s.dayNum, dim && { color: colors.sub }]}>{d.date}</Text>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        {sub ? <Text style={s.times}>{sub}</Text> : null}
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {d.today && <Pill text="Today" tone="green" />}
          {d.estimate && <Pill text="Needs verifying" tone="amber" />}
          {d.edited && <Pill text="edited" tone="grey" />}
        </View>
      </View>
      {right}
    </View>
  );
}

const s = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 6 },
  h1: { fontSize: 34, fontWeight: '800', color: colors.text },
  weekNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginBottom: 12,
  },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontSize: 36, color: colors.orange, fontWeight: '600', marginTop: -4 },
  weekLabel: { fontSize: 20, fontWeight: '800', color: colors.text },
  small: { fontSize: 14, color: colors.sub },
  totals: { flexDirection: 'row' },
  big: { fontSize: 32, fontWeight: '800', color: colors.text },
  payRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  payValue: { fontSize: 22, fontWeight: '800', color: colors.text },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 14 },
  todayRow: { backgroundColor: '#FAFAFA' },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.silver },
  dateBox: { width: 44, alignItems: 'center' },
  dayName: { fontSize: 13, fontWeight: '700', color: colors.orange, textTransform: 'uppercase' },
  dayNum: { fontSize: 22, fontWeight: '800', color: colors.text },
  times: { fontSize: 16, fontWeight: '600', color: colors.text },
  hours: { fontSize: 18, fontWeight: '800', color: colors.text },
  hint: { fontSize: 14, color: colors.sub, textAlign: 'center', marginTop: 4 },
});
