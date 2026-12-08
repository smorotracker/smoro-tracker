import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DayMap, type JumpRequest } from '../components/DayMap';
import { localDate, type DayOffNote, type RouteRow } from '../engine';
import { loadDay, type LoadedDay } from '../data/loadDay';
import { loadOverrides, saveDayOff, saveOverrides } from '../storage/events';
import { GREY, hm, hours, INK, MUTED, ORANGE, span } from '../ui/format';

const STATUS_TEXT = {
  noWork: 'Not at work yet',
  open: 'On the clock',
  askEarlyFinish: 'Home early',
  closed: 'Day done',
  dayOff: 'Day off',
} as const;

function rowTitle(r: RouteRow): string {
  if (r.role === 'transit') return `Transit${r.stops && r.stops > 1 ? ` · ${r.stops} stops` : ''}`;
  return r.label;
}

export default function Today() {
  const [data, setData] = useState<LoadedDay | null>(null);
  const [jump, setJump] = useState<JumpRequest | undefined>();
  const [replayAt, setReplayAt] = useState<number>(-1);
  const [showDayOff, setShowDayOff] = useState(false);
  const date = localDate(Date.now());

  const refresh = useCallback(() => {
    loadDay(date).then(setData);
  }, [date]);

  useFocusEffect(refresh);

  if (!data) return null;
  const { day, events, settings } = data;
  const stops = day.route.filter((r) => r.role !== 'transit');

  const finishEarly = async () => {
    const lastWork = [...day.route].reverse().find((r) => r.isWork && r.depart !== null);
    if (!lastWork?.depart) return;
    const o = (await loadOverrides(date)) ?? {};
    await saveOverrides(date, { ...o, finish: lastWork.depart });
    refresh();
  };

  const dayOff = async (note: DayOffNote) => {
    const open = day.status === 'open' || day.status === 'askEarlyFinish';
    await saveDayOff(date, open ? { note, halfDayAt: Date.now() } : { note });
    setShowDayOff(false);
    refresh();
  };

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.card}>
        <Text style={styles.status}>{STATUS_TEXT[day.status]}</Text>
        <Text style={styles.big}>
          {hm(day.start.final)} – {hm(day.finish.final)}
        </Text>
        <View style={styles.row}>
          <Text style={styles.stat}>{hours(day.paidMinutes)} h paid</Text>
          {day.overtimeMinutes > 0 && <Text style={styles.stat}>{hours(day.overtimeMinutes)} h OT</Text>}
          {day.lunchMinutes.final > 0 && <Text style={styles.stat}>{day.lunchMinutes.final}m lunch</Text>}
        </View>
        {day.needsVerifying && <Text style={styles.warn}>Finish needs verifying</Text>}
        {(day.start.source === 'codie' || day.finish.source === 'codie') && <Text style={styles.tag}>edited</Text>}
        {settings.demo && <Text style={styles.tag}>Demo data</Text>}
      </View>

      {day.status === 'askEarlyFinish' && (
        <View style={styles.ask}>
          <Text style={styles.askText}>You're home early. Finishing early today?</Text>
          <View style={styles.row}>
            <Pressable style={styles.btn} onPress={finishEarly}>
              <Text style={styles.btnText}>Yes, finished</Text>
            </Pressable>
          </View>
        </View>
      )}

      <DayMap
        route={day.route}
        events={events}
        jump={jump}
        onReplayChange={(active, i) => setReplayAt(active ? i : -1)}
      />

      <Text style={styles.h2}>Today's route</Text>
      {/* Bottom-to-top: Home at the bottom, latest stop at the top. */}
      {[...day.route].reverse().map((r) => {
        const stopIndex = stops.indexOf(r);
        const highlighted = stopIndex !== -1 && stopIndex === replayAt;
        return (
          <Pressable
            key={`${r.role}-${r.arrive}`}
            style={[styles.routeRow, highlighted && styles.routeRowOn, r.role === 'transit' && styles.transit]}
            disabled={stopIndex === -1}
            onPress={() => setJump({ index: stopIndex, nonce: Date.now() })}
          >
            <Text style={[styles.routeTitle, r.role === 'transit' && styles.transitText]}>{rowTitle(r)}</Text>
            {r.role === 'transit' ? (
              <Text style={styles.transitText}>{r.depart ? span(r.depart - r.arrive) : ''} driving</Text>
            ) : (
              <Text style={styles.routeTime}>
                {hm(r.arrive)} – {r.depart ? hm(r.depart) : 'now'}
              </Text>
            )}
          </Pressable>
        );
      })}

      {day.status !== 'dayOff' && day.status !== 'closed' && (
        <View>
          <Pressable style={styles.secondary} onPress={() => setShowDayOff(!showDayOff)}>
            <Text style={styles.secondaryText}>Day off</Text>
          </Pressable>
          {showDayOff && (
            <View style={styles.row}>
              {(['Sick', 'RDO', 'Holiday', 'Other'] as DayOffNote[]).map((n) => (
                <Pressable key={n} style={styles.chip} onPress={() => dayOff(n)}>
                  <Text style={styles.chipText}>{n}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 14, backgroundColor: '#fff' },
  card: { backgroundColor: GREY, borderRadius: 16, padding: 18, gap: 6 },
  status: { fontSize: 17, fontWeight: '700', color: MUTED },
  big: { fontSize: 42, fontWeight: '800', color: INK },
  row: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  stat: { fontSize: 17, fontWeight: '600', color: INK },
  warn: { fontSize: 16, color: '#B00020', fontWeight: '700' },
  tag: { alignSelf: 'flex-start', fontSize: 13, color: MUTED, borderWidth: 1, borderColor: '#ccc', borderRadius: 8, paddingHorizontal: 6 },
  ask: { backgroundColor: '#FFF1E6', borderRadius: 16, padding: 16, gap: 10 },
  askText: { fontSize: 18, fontWeight: '700', color: INK },
  btn: { backgroundColor: ORANGE, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 16 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  h2: { fontSize: 20, fontWeight: '800', color: INK, marginTop: 4 },
  routeRow: { flexDirection: 'row', justifyContent: 'space-between', padding: 14, borderRadius: 12, backgroundColor: GREY },
  routeRowOn: { backgroundColor: '#FFE2CC' },
  routeTitle: { fontSize: 17, fontWeight: '700', color: INK },
  routeTime: { fontSize: 17, color: INK },
  transit: { backgroundColor: '#fff', paddingVertical: 6 },
  transitText: { fontSize: 14, color: MUTED },
  secondary: { padding: 12, alignItems: 'center' },
  secondaryText: { fontSize: 16, color: MUTED, fontWeight: '600' },
  chip: { borderWidth: 1, borderColor: INK, borderRadius: 16, paddingVertical: 6, paddingHorizontal: 12 },
  chipText: { fontSize: 15, color: INK },
});
