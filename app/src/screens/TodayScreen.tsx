import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Logo } from '../components/Logo';
import { MapCard } from '../components/MapCard';
import { Sheet } from '../components/Sheet';
import { Button, Card, Pill, SectionTitle } from '../components/ui';
import { fmtHM, money, payFor, Stop, today, todayStops } from '../data';
import { colors } from '../theme';

export function TodayScreen() {
  const [fixOpen, setFixOpen] = useState(false);
  const [offOpen, setOffOpen] = useState(false);
  const pay = payFor(today.workedMins / 60);
  const route = [...todayStops].reverse(); // latest on top, Home at the bottom

  return (
    <>
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={s.header}>
          <View>
            <Text style={s.date}>{today.dateLong}</Text>
            <Text style={s.h1}>Today</Text>
          </View>
          <Logo size={44} />
        </View>

        {/* Hours first */}
        <Card>
          <View style={s.rowBetween}>
            <Pill text="● On site" tone="green" />
            <Text style={s.small}>Updated 1 min ago</Text>
          </View>
          <Text style={s.big}>{fmtHM(today.workedMins)}</Text>
          <Text style={s.small}>worked (lunch taken off)</Text>

          <View style={s.stats}>
            <Stat label="Start" value={today.start} />
            <Stat label="Finish" value={today.finish ?? '—'} />
            <Stat label="Lunch" value={`${today.lunchMins}m`} />
          </View>

          <View style={s.payRow}>
            <Text style={s.payValue}>{money(pay)}</Text>
            <Pill text="Estimate" tone="grey" />
          </View>
        </Card>

        <View style={s.rowBetween}>
          <SectionTitle>Map</SectionTitle>
          <Text style={[s.small, { marginRight: 32 }]}>▶ Replay day</Text>
        </View>
        <MapCard stops={todayStops} />

        <SectionTitle>Today's route</SectionTitle>
        <Card style={{ paddingVertical: 4 }}>
          {route.map((stop, i) => (
            <RouteRow key={stop.id} stop={stop} last={i === route.length - 1} />
          ))}
        </Card>

        <View style={s.buttons}>
          <Button title="Fix times" onPress={() => setFixOpen(true)} />
          <View style={{ width: 12 }} />
          <Button title="Day off" kind="secondary" onPress={() => setOffOpen(true)} />
        </View>
      </ScrollView>

      <FixTimesSheet visible={fixOpen} onClose={() => setFixOpen(false)} />
      <DayOffSheet visible={offOpen} onClose={() => setOffOpen(false)} />
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.small}>{label}</Text>
    </View>
  );
}

function RouteRow({ stop, last }: { stop: Stop; last: boolean }) {
  if (stop.kind === 'transit') {
    return (
      <View style={[s.routeRow, !last && s.divider]}>
        <View style={[s.dot, { backgroundColor: colors.line }]}>
          <Text style={[s.dotText, { color: colors.sub }]}>⋯</Text>
        </View>
        <Text style={[s.routeTitle, { color: colors.sub, fontWeight: '600' }]}>Transit</Text>
        <Text style={s.routeRight}>{fmtHM(stop.minutes)}</Text>
      </View>
    );
  }
  const named = stop.kind !== 'job';
  const live = stop.kind === 'job' && !stop.leave;
  const time = stop.arrive ? stop.arrive : `Left ${stop.leave}`;
  return (
    <View style={[s.routeRow, !last && s.divider]}>
      <View style={[s.dot, { backgroundColor: named ? colors.black : colors.orange }]}>
        <Text style={[s.dotText, { color: named ? '#fff' : colors.black }]}>{stop.pin}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.routeTitle}>{stop.label}</Text>
        <Text style={s.small}>
          {time}
          {stop.kind === 'wholesaler' ? ' · Wholesaler' : ''}
        </Text>
      </View>
      {live ? <Pill text="Now" tone="green" /> : stop.minutes ? <Text style={s.routeRight}>{fmtHM(stop.minutes)}</Text> : null}
    </View>
  );
}

function FixTimesSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const rows = [
    { label: 'Start', auto: '6:12am', final: '6:12am' },
    { label: 'Finish', auto: '—', final: '—' },
    { label: 'Lunch', auto: '30m', final: '30m' },
    { label: '1st job', auto: '7:02am', final: '7:02am' },
    { label: '2nd job', auto: '11:31am', final: '11:31am' },
  ];
  return (
    <Sheet visible={visible} title="Fix times" onClose={onClose}>
      <Card style={{ paddingVertical: 4 }}>
        {rows.map((r, i) => (
          <Pressable key={r.label} style={[s.fixRow, i < rows.length - 1 && s.divider]}>
            <Text style={[s.routeTitle, { flex: 1 }]}>{r.label}</Text>
            <Text style={s.fixValue}>{r.final}</Text>
            <Pill text="auto" tone="grey" />
          </Pressable>
        ))}
      </Card>
      <Text style={s.hint}>Tap a time to change it.{'\n'}Your change always wins.</Text>
    </Sheet>
  );
}

function DayOffSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [note, setNote] = useState('Sick');
  const [half, setHalf] = useState(true);
  return (
    <Sheet visible={visible} title="Day off" onClose={onClose}>
      <SectionTitle>Reason</SectionTitle>
      <View style={s.chips}>
        {['Sick', 'RDO', 'Holiday', 'Other'].map((n) => (
          <Pressable key={n} onPress={() => setNote(n)} style={[s.chip, note === n && s.chipOn]}>
            <Text style={[s.chipText, note === n && { color: '#fff' }]}>{n}</Text>
          </Pressable>
        ))}
      </View>

      <Card>
        <Pressable style={s.rowBetween} onPress={() => setHalf(!half)}>
          <View>
            <Text style={s.routeTitle}>Half day</Text>
            <Text style={s.small}>Keep this morning</Text>
          </View>
          <View style={[s.check, half && s.checkOn]}>{half && <Text style={{ color: '#fff', fontWeight: '900' }}>✓</Text>}</View>
        </Pressable>
      </Card>

      <View style={s.buttons}>
        <Button title="Stop tracking today" onPress={onClose} />
      </View>
      <Text style={s.hint}>Today only. Back on tomorrow.</Text>
    </Sheet>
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
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  small: { fontSize: 14, color: colors.sub },
  big: { fontSize: 56, fontWeight: '800', color: colors.text, marginTop: 10, letterSpacing: -1 },
  stats: {
    flexDirection: 'row',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.silver,
  },
  statValue: { fontSize: 20, fontWeight: '700', color: colors.text },
  payRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  payValue: { fontSize: 22, fontWeight: '800', color: colors.text },
  routeRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.silver },
  dot: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  dotText: { fontSize: 14, fontWeight: '800' },
  routeTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  routeRight: { fontSize: 17, fontWeight: '700', color: colors.text, marginLeft: 'auto' },
  buttons: { flexDirection: 'row', marginHorizontal: 16, marginTop: 4 },
  fixRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 10 },
  fixValue: { fontSize: 17, fontWeight: '700', color: colors.orange },
  hint: { fontSize: 15, color: colors.sub, textAlign: 'center', marginTop: 12, lineHeight: 22 },
  chips: { flexDirection: 'row', gap: 8, marginHorizontal: 16, marginBottom: 14, flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.line,
  },
  chipOn: { backgroundColor: colors.black, borderColor: colors.black },
  chipText: { fontSize: 16, fontWeight: '700', color: colors.text },
  check: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.silver,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.orange, borderColor: colors.orange },
});
