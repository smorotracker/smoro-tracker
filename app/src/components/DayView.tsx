import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fmtMins, fmtMinsShort, fmtTime, payWeekStart } from '../engine/time';
import { DayResult, EarlyStart, RouteRow } from '../engine/types';
import { lookupAddress } from '../services/tracking';
import { useApp } from '../state/AppState';
import { colors } from '../theme';
import { DayOffSheet } from './DayOffSheet';
import { FixTimesSheet } from './FixTimesSheet';
import { ChevronDown, ChevronUp, PencilIcon } from './icons';
import { MapCard } from './map/MapCard';
import { tripsFor, useReplay } from './map/shared';
import { Button, Card, CardLabel, Pill, ui } from './ui';

const money = (n: number) => `$${n.toFixed(2)}`;

function statusPill(r: DayResult, isToday: boolean) {
  const sh = r.shift;
  if (r.status === 'dayoff') return <Pill text={r.dayOff?.half ? `${r.dayOff.note} · half day` : r.dayOff?.note ?? 'Day off'} tone="accent" dot />;
  if (r.status === 'none') return <Pill text={isToday ? 'Not started' : 'No work'} tone="grey" />;
  if (sh?.finish.final != null && (r.status === 'closed' || r.status === 'finished'))
    return <Pill text={`Off ${fmtTime(sh.finish.final)}`} dot />;
  const last = [...r.rows].reverse().find((x) => x.kind !== 'transit');
  if (last && last.leave === undefined && last.kind !== 'home') return <Pill text={`On at ${last.label}`} tone="green" dot />;
  return <Pill text="Driving" tone="green" dot />;
}

/** "On at Shed · Off at 2nd job" */
function onOffText(r: DayResult) {
  const sh = r.shift;
  if (!sh) return '';
  const on = r.rows.find((x) => x.arrive === sh.start.final);
  const off = r.rows.find((x) => x.leave !== undefined && x.leave === sh.finish.final);
  return [on && `On at ${on.label}`, off && `Off at ${off.label}`].filter(Boolean).join(' · ');
}

/** "Varsity Lakes" from "7 Blue Ridge Cres, Varsity Lakes QLD 4227". */
function suburb(address: string | null) {
  if (!address) return null;
  const part = address.split(',').map((x) => x.trim()).filter(Boolean);
  const last = part.length > 1 ? part[part.length - 1] : null;
  return last ? last.replace(/\s+(QLD|NSW|VIC|SA|WA|TAS|NT|ACT)\b.*$/i, '') : null;
}

/** "Start earlier?" — one small card per offer. Only offers; nothing moves until he taps. */
function EarlyStartCard({ e, onStart }: { e: EarlyStart; onStart: () => void }) {
  const where = suburb(useAddress({ id: e.id, kind: 'job', label: '', minutes: e.minutes, lat: e.lat, lon: e.lon }));
  return (
    <Card>
      <CardLabel>Start earlier?</CardLabel>
      <View style={s.earlyRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.earlyTime}>{fmtTime(e.arrive)}</Text>
          <Text style={s.earlySub} numberOfLines={1}>
            {[where, `${e.minutes} min`].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <Button title="Start here" small onPress={onStart} />
      </View>
    </Card>
  );
}

/** Saved address, or looked up from the map (iPhone only). */
function useAddress(row: RouteRow | undefined) {
  const [looked, setLooked] = useState<string | null>(null);
  const lat = row?.lat;
  const lon = row?.lon;
  const known = row?.address;
  useEffect(() => {
    if (known || lat === undefined || lon === undefined) return;
    let live = true;
    lookupAddress(lat, lon).then((a) => live && setLooked(a));
    return () => {
      live = false;
    };
  }, [known, lat, lon]);
  return known ?? looked;
}

export function DayView({ r, isToday, showDayOff }: { r: DayResult; isToday: boolean; showDayOff?: boolean }) {
  const { answerEarly, startHere, undoStart, today } = useApp();
  const inPayWeek = r.day >= payWeekStart(today);
  const [fixOpen, setFixOpen] = useState(false);
  const [offOpen, setOffOpen] = useState(false);
  const trips = useMemo(() => tripsFor(r.rows, r.path), [r.rows, r.path]);
  const replay = useReplay(trips);
  const stops = r.rows.filter((x) => x.kind !== 'transit' && x.lat !== undefined);
  const lastSite = [...stops].reverse().find((x) => x.kind !== 'home') ?? stops[stops.length - 1];
  const address = useAddress(lastSite);
  const sh = r.shift;
  const route = [...r.rows].reverse(); // latest on top, Home at the bottom

  const onRowPress = (row: RouteRow) => {
    if (!replay.playing) return false;
    const i = stops.indexOf(row);
    if (i >= 0) replay.jumpTo(i - 1);
    return true;
  };

  return (
    <>
      {r.askEarlyHome && (
        <Card style={{ borderColor: colors.accent }}>
          <Text style={s.bannerTitle}>{"You're home early"}</Text>
          <Text style={s.bannerSub}>Finishing early today?</Text>
          <View style={s.btnRow}>
            <Button title="Yes" onPress={() => answerEarly(r.day, 'yes')} />
            <Button title="No" kind="secondary" onPress={() => answerEarly(r.day, 'no')} />
          </View>
        </Card>
      )}

      {/* Hours */}
      <Card>
        <CardLabel>{isToday ? 'Working time today' : 'Working time'}</CardLabel>
        <Text style={s.big} adjustsFontSizeToFit numberOfLines={1}>
          {sh ? fmtMins(r.paidMins) : '0h 0m'}
        </Text>
        <Text style={s.lunch}>
          {sh && sh.lunchMins.final ? `Lunch −${sh.lunchMins.final} min` : 'No lunch taken off'}
          {sh?.lunchMins.source === 'codie' ? <Text style={s.edited}> · edited</Text> : null}
        </Text>
        <View style={s.pillRow}>
          {statusPill(r, isToday)}
          {(sh?.finishEstimated || sh?.homeLate) && <Pill text="Check finish" tone="amber" />}
          {r.holiday ? <Pill text={r.holiday} tone="grey" /> : null}
        </View>

        {sh && (
          <>
            <View style={[ui.divider, { marginVertical: 20 }]} />
            <View style={s.stats}>
              <Stat label="Start" value={fmtTime(sh.start.final)} edited={sh.start.source === 'codie'} />
              <Stat label="Finish" value={sh.finish.final === null ? '—' : fmtTime(sh.finish.final)} edited={sh.finish.source === 'codie'} />
              <Stat label="Pay est." value={money(r.pay)} />
            </View>
            {onOffText(r) ? <Text style={s.onOff}>{onOffText(r)}</Text> : null}
            {r.overtimeMins > 0 && <Text style={s.onOff}>Includes {fmtMins(r.overtimeMins)} overtime</Text>}
          </>
        )}

        {r.status === 'none' && isToday && <Text style={s.onOff}>Nothing to do. Your start shows up here when you get to site.</Text>}

        <Pressable onPress={() => setFixOpen(true)} style={s.fixLink} accessibilityRole="button">
          <PencilIcon color={colors.text} />
          <Text style={s.fixText}>Fix times</Text>
        </Pressable>
      </Card>

      {/* Start earlier? (from the Muse tracker) */}
      {r.startPicked && sh && (
        <Card>
          <View style={s.earlyRow}>
            <Text style={[s.earlyTime, { flex: 1 }]}>Start {fmtTime(sh.start.final)} ✓</Text>
            <Button title="Undo" kind="secondary" small onPress={() => undoStart(r.day)} />
          </View>
        </Card>
      )}
      {inPayWeek &&
        r.earlyStarts.map((e) => <EarlyStartCard key={e.id} e={e} onStart={() => startHere(r.day, e, sh?.start.auto ?? null)} />)}

      {/* Last site + map */}
      {r.status !== 'dayoff' && (
        <Card>
          <View style={s.siteHead}>
            <View style={{ flex: 1 }}>
              <CardLabel>Last site</CardLabel>
              <Text style={s.siteName} numberOfLines={1}>
                {lastSite?.label ?? '—'}
              </Text>
              {address ? <Text style={s.address}>{address}</Text> : null}
            </View>
            <Button title="Review / Edit" kind="link" small onPress={() => setFixOpen(true)} />
          </View>
          <MapCard rows={r.rows} path={r.path} trips={trips} replay={replay} />
        </Card>
      )}

      {/* Route timeline */}
      {r.status !== 'dayoff' && route.length > 0 && (
        <Card>
          <CardLabel style={{ marginBottom: 14 }}>{isToday ? "Today's route" : 'Route'}</CardLabel>
          {route.map((row, i) => (
            <TimelineRow key={row.id + i} row={row} first={i === 0} last={i === route.length - 1} onPress={onRowPress} />
          ))}
        </Card>
      )}

      {showDayOff && (
        <View style={s.btnRowOuter}>
          <Button title="Day off" kind="secondary" onPress={() => setOffOpen(true)} />
        </View>
      )}

      <FixTimesSheet r={r} visible={fixOpen} onClose={() => setFixOpen(false)} />
      <DayOffSheet r={r} visible={offOpen} onClose={() => setOffOpen(false)} />
    </>
  );
}

function Stat({ label, value, edited }: { label: string; value: string; edited?: boolean }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={s.statValue} adjustsFontSizeToFit numberOfLines={1}>
        {value}
      </Text>
      <Text style={s.statLabel}>
        {label}
        {edited ? <Text style={s.edited}> · edited</Text> : null}
      </Text>
    </View>
  );
}

const RAIL = 56;

function TimelineRow({ row, first, last, onPress }: { row: RouteRow; first: boolean; last: boolean; onPress: (r: RouteRow) => boolean }) {
  const [open, setOpen] = useState(false);
  const address = useAddress(open ? row : undefined);

  if (row.kind === 'transit') {
    return (
      <View style={s.tRow}>
        <View style={s.rail}>
          <View style={[s.line, s.lineTransit]} />
          <View style={s.transitDot} />
        </View>
        <Text style={s.transitText}>Transit · {fmtMinsShort(row.minutes)}</Text>
      </View>
    );
  }

  const current = row.leave === undefined;
  const time =
    row.arrive === undefined
      ? row.leave !== undefined
        ? `Left ${fmtTime(row.leave)}`
        : ''
      : current
        ? `${fmtTime(row.arrive)} · still here`
        : `${fmtTime(row.arrive)} – ${fmtTime(row.leave!)}`;

  return (
    <Pressable onPress={() => onPress(row) || setOpen(!open)} style={s.tRow} accessibilityRole="button">
      <View style={s.rail}>
        {!first && <View style={[s.line, s.lineTop]} />}
        {!last && <View style={[s.line, s.lineBottom]} />}
        {current ? (
          <View style={s.halo}>
            <View style={s.dotCurrent} />
          </View>
        ) : (
          <View style={[s.dot, row.kind === 'job' && s.dotJob]}>
            {row.kind === 'job' ? <Text style={s.dotNum}>{row.jobNumber}</Text> : null}
          </View>
        )}
      </View>
      <View style={{ flex: 1, paddingVertical: 14 }}>
        <View style={s.titleRow}>
          <Text style={s.rowTitle} numberOfLines={1}>
            {row.label}
          </Text>
          {current && <Pill text="Current" small />}
          {row.labelEdited && <Text style={s.edited}>edited</Text>}
        </View>
        <Text style={s.rowSub}>
          {time}
          {row.kind === 'wholesaler' ? ' · Wholesaler' : ''}
        </Text>
        {open && (
          <View style={{ marginTop: 6, gap: 2 }}>
            {address ? <Text style={s.rowSub}>{address}</Text> : null}
            {row.leaveEstimated && <Text style={[s.rowSub, { color: colors.amber }]}>Leaving time is a guess</Text>}
          </View>
        )}
      </View>
      <View style={s.rowRight}>
        <Text style={s.rowDur}>{fmtMins(row.minutes)}</Text>
        {open ? <ChevronUp color={colors.sub} /> : <ChevronDown color={colors.sub} />}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  big: { fontSize: 76, lineHeight: 84, fontWeight: '900', color: colors.accent, letterSpacing: -1.5 },
  lunch: { fontSize: 20, color: colors.sub, marginTop: 4 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 },
  stats: { flexDirection: 'row', gap: 10 },
  statValue: { fontSize: 23, fontWeight: '900', color: colors.text },
  statLabel: { fontSize: 17, color: colors.sub, marginTop: 4 },
  onOff: { fontSize: 17, color: colors.sub, marginTop: 16 },
  edited: { color: colors.accent, fontWeight: '700', fontSize: 14 },
  fixLink: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 22, alignSelf: 'flex-start', paddingVertical: 6 },
  fixText: { fontSize: 20, fontWeight: '600', color: colors.text },

  siteHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  siteName: { fontSize: 34, fontWeight: '900', color: colors.text },
  address: { fontSize: 18, color: colors.sub, marginTop: 6, lineHeight: 24 },

  tRow: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  rail: { width: RAIL, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  line: { position: 'absolute', width: 2, backgroundColor: colors.raised, left: RAIL / 2 - 1 },
  lineTop: { top: 0, height: '50%' },
  lineBottom: { bottom: 0, height: '50%' },
  lineTransit: { top: 0, bottom: 0, backgroundColor: '#2A4257' },
  transitDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent, opacity: 0.7 },
  transitText: { fontSize: 17, fontWeight: '600', color: colors.sub, paddingVertical: 12 },
  dot: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.accent, borderWidth: 3, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  dotJob: { width: 28, height: 28, borderRadius: 14, borderWidth: 0 },
  dotNum: { fontSize: 14, fontWeight: '800', color: colors.accentInk },
  halo: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  dotCurrent: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.accent, borderWidth: 4, borderColor: colors.accentInk },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowTitle: { fontSize: 21, fontWeight: '800', color: colors.text, flexShrink: 1 },
  rowSub: { fontSize: 17, color: colors.sub, marginTop: 4 },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingTop: 18 },
  rowDur: { fontSize: 18, fontWeight: '800', color: colors.text },

  bannerTitle: { color: colors.text, fontSize: 24, fontWeight: '900' },
  bannerSub: { color: colors.sub, fontSize: 18, marginTop: 4 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  btnRowOuter: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 16 },
  earlyRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 },
  earlyTime: { fontSize: 26, fontWeight: '900', color: colors.text },
  earlySub: { fontSize: 15, color: colors.sub, marginTop: 2 },
});
