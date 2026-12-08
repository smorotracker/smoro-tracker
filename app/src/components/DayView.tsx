import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fmtMins, fmtTime } from '../engine/time';
import { DayResult, RouteRow } from '../engine/types';
import { useApp } from '../state/AppState';
import { colors } from '../theme';
import { DayOffSheet } from './DayOffSheet';
import { FixTimesSheet } from './FixTimesSheet';
import { MapCard } from './map/MapCard';
import { tripsFor, useReplay } from './map/shared';
import { Button, Card, Pill, SectionTitle } from './ui';

const money = (n: number) => `$${n.toFixed(2)}`;

function statusPill(r: DayResult, isToday: boolean) {
  if (r.status === 'dayoff') return <Pill text={r.dayOff?.note ?? 'Day off'} tone="orange" />;
  if (r.status === 'closed' || r.status === 'finished') return <Pill text="✓ Finished" tone="grey" />;
  if (r.status === 'none') return <Pill text={isToday ? 'Not started' : 'No work'} tone="grey" />;
  const last = [...r.rows].reverse().find((x) => x.kind !== 'transit');
  if (last && last.leave === undefined && last.kind !== 'home') return <Pill text="● On site" tone="green" />;
  return <Pill text="● Driving" tone="green" />;
}

export function DayView({ r, isToday }: { r: DayResult; isToday: boolean }) {
  const { answerEarly } = useApp();
  const [fixOpen, setFixOpen] = useState(false);
  const [offOpen, setOffOpen] = useState(false);
  const trips = useMemo(() => tripsFor(r.rows, r.path), [r.rows, r.path]);
  const replay = useReplay(trips);
  const stops = r.rows.filter((x) => x.kind !== 'transit' && x.lat !== undefined);
  const sh = r.shift;
  const route = [...r.rows].reverse(); // latest on top, Home at the bottom

  const onRowPress = (row: RouteRow) => {
    if (!replay.playing) return;
    const i = stops.indexOf(row);
    if (i >= 0) replay.jumpTo(i - 1);
  };

  return (
    <>
      {r.askEarlyHome && (
        <Card style={{ backgroundColor: colors.black }}>
          <Text style={s.bannerTitle}>{"You're home early"}</Text>
          <Text style={s.bannerSub}>Finishing early today?</Text>
          <View style={[s.buttons, { marginHorizontal: 0, marginTop: 12 }]}>
            <Button title="Yes" kind="secondary" onPress={() => answerEarly(r.day, 'yes')} />
            <View style={{ width: 10 }} />
            <Button title="No" kind="secondary" onPress={() => answerEarly(r.day, 'no')} />
          </View>
        </Card>
      )}

      <Card>
        <View style={s.rowBetween}>
          {statusPill(r, isToday)}
          {r.holiday ? <Text style={s.small}>{r.holiday}</Text> : null}
        </View>
        <Text style={s.big}>{sh ? fmtMins(r.paidMins) : '—'}</Text>
        <Text style={s.small}>{sh ? (sh.lunchMins.final ? 'worked (lunch taken off)' : 'worked') : 'no hours yet'}</Text>

        {sh && (
          <>
            <View style={s.stats}>
              <Stat label="Start" value={fmtTime(sh.start.final)} edited={sh.start.source === 'codie'} />
              <Stat
                label="Finish"
                value={sh.finish.final === null ? '—' : fmtTime(sh.finish.final)}
                edited={sh.finish.source === 'codie'}
              />
              <Stat label="Lunch" value={`${sh.lunchMins.final}m`} edited={sh.lunchMins.source === 'codie'} />
            </View>
            {sh.finishEstimated && (
              <View style={{ marginTop: 10 }}>
                <Pill text="Finish needs verifying" tone="amber" />
              </View>
            )}
            <View style={s.payRow}>
              <Text style={s.payValue}>{money(r.pay)}</Text>
              <Pill text="Estimate" tone="grey" />
              {r.overtimeMins > 0 && <Text style={s.small}>incl. {fmtMins(r.overtimeMins)} OT</Text>}
            </View>
          </>
        )}
      </Card>

      {r.status !== 'dayoff' && (
        <>
          <SectionTitle>Map</SectionTitle>
          <MapCard rows={r.rows} path={r.path} trips={trips} replay={replay} />

          {route.length > 0 && (
            <>
              <SectionTitle>{isToday ? "Today's route" : 'Route'}</SectionTitle>
              <Card style={{ paddingVertical: 4 }}>
                {route.map((row, i) => (
                  <RouteRowView key={row.id + i} row={row} last={i === route.length - 1} onPress={() => onRowPress(row)} />
                ))}
              </Card>
            </>
          )}
        </>
      )}

      <View style={s.buttons}>
        <Button title="Fix times" onPress={() => setFixOpen(true)} />
        <View style={{ width: 12 }} />
        <Button title="Day off" kind="secondary" onPress={() => setOffOpen(true)} />
      </View>

      <FixTimesSheet r={r} visible={fixOpen} onClose={() => setFixOpen(false)} />
      <DayOffSheet r={r} visible={offOpen} onClose={() => setOffOpen(false)} />
    </>
  );
}

function Stat({ label, value, edited }: { label: string; value: string; edited?: boolean }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.small}>
        {label}
        {edited ? <Text style={s.editedTag}> · edited</Text> : null}
      </Text>
    </View>
  );
}

function RouteRowView({ row, last, onPress }: { row: RouteRow; last: boolean; onPress: () => void }) {
  if (row.kind === 'transit') {
    return (
      <View style={[s.routeRow, !last && s.divider]}>
        <View style={[s.dot, { backgroundColor: colors.line }]}>
          <Text style={[s.dotText, { color: colors.sub }]}>⋯</Text>
        </View>
        <Text style={[s.routeTitle, { color: colors.sub, fontWeight: '600' }]}>Transit</Text>
        <Text style={s.routeRight}>{fmtMins(row.minutes)}</Text>
      </View>
    );
  }
  const named = row.kind !== 'job';
  const here = row.leave === undefined;
  const time = row.arrive !== undefined ? fmtTime(row.arrive) : '';
  return (
    <Pressable onPress={onPress} style={[s.routeRow, !last && s.divider]}>
      <View style={[s.dot, { backgroundColor: named ? colors.black : colors.orange }]}>
        <Text style={[s.dotText, { color: named ? '#fff' : colors.black }]}>{row.pin}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.routeTitle}>
          {row.label}
          {row.labelEdited ? <Text style={s.editedTag}> · edited</Text> : null}
        </Text>
        <Text style={s.small}>
          {time}
          {row.leave !== undefined && row.kind !== 'home' ? ` – ${fmtTime(row.leave)}` : ''}
          {row.kind === 'wholesaler' ? ' · Wholesaler' : ''}
        </Text>
      </View>
      {here && row.kind !== 'home' ? <Pill text="Now" tone="green" /> : row.kind !== 'home' ? <Text style={s.routeRight}>{fmtMins(row.minutes)}</Text> : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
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
  editedTag: { color: colors.orange, fontWeight: '700' },
  payRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  payValue: { fontSize: 22, fontWeight: '800', color: colors.text },
  routeRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.silver },
  dot: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  dotText: { fontSize: 14, fontWeight: '800' },
  routeTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  routeRight: { fontSize: 17, fontWeight: '700', color: colors.text, marginLeft: 'auto' },
  buttons: { flexDirection: 'row', marginHorizontal: 16, marginTop: 4 },
  bannerTitle: { color: '#fff', fontSize: 20, fontWeight: '800' },
  bannerSub: { color: colors.silver, fontSize: 16, marginTop: 2 },
});
