import { Feather } from '@expo/vector-icons';
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DAY_LONG, fmtTime, MONTH_SHORT, weekday } from '../engine/time';
import { fullDayAt } from '../engine/insights';
import { ClockButton } from './ClockButton';
import { overtimeAfterMins, rateSet } from '../engine/rates';
import { DayResult, RouteRow } from '../engine/types';
import { useApp } from '../state/AppState';
import { clock, colors, hm, radius } from '../theme';
import { DayOffSheet } from './DayOffSheet';
import { FixTimesSheet } from './FixTimesSheet';
import { ProfileButton } from './Avatar';
import { addressFor } from '../services/address';
import { MapCard } from './map/MapCard';
import { useFocusOn } from './MapShell';
import { NoteCard } from './NoteCard';
import { stopsFor, tripsFor, useReplay } from './map/shared';
import { breaks } from '../engine/breaks';

const money = (n: number) => `$${n.toFixed(2)}`;
const t = (v: number) => clock(fmtTime(v));

/** "Tuesday 8 Dec" */
function title(day: string) {
  const d = Number(day.slice(8, 10));
  // Non-breaking space keeps "9 Dec" together if it has to wrap.
  return `${DAY_LONG[weekday(day)]} ${d}\u00A0${MONTH_SHORT[Number(day.slice(5, 7)) - 1]}`;
}

/** Street address for the last site, from the phone's map service. */
function useAddress(row?: RouteRow) {
  const [addr, setAddr] = useState<string | null>(null);
  useEffect(() => {
    setAddr(null);
    if (!row || row.lat === undefined || row.lon === undefined) return;
    let live = true;
    void addressFor(row.lat, row.lon).then((a) => {
      if (live && a) setAddr([a.street, a.suburb].filter(Boolean).join(',\n'));
    });
    return () => {
      live = false;
    };
  }, [row?.lat, row?.lon]);
  return addr;
}

function StatusPill({ r, off }: { r: DayResult; off?: boolean }) {
  const sh = r.shift;
  const wd = weekday(r.day);
  let text = off ? 'Tracking off' : wd === 0 || wd === 6 ? 'Weekend' : r.holiday ? 'Public holiday' : 'Not started';
  if (r.status === 'dayoff') text = r.dayOff?.note ?? 'Day off';
  else if (sh?.finish.final != null) text = `Off ${t(sh.finish.final)}`;
  else if (sh) text = `${r.clockedOn ? 'Clocked on' : 'On'} since ${t(sh.start.final)}`;
  return (
    <View style={s.statusPill}>
      <View style={s.statusDot} />
      <Text style={s.statusText}>{text}</Text>
    </View>
  );
}

export function DayView({
  r,
  isToday,
  afterWork,
  inSheet,
  onTurnOn,
  outsideReplay,
}: {
  r: DayResult;
  isToday: boolean;
  afterWork?: ReactNode;
  inSheet?: boolean;
  onTurnOn?: () => void;
  /** Workday: the map is the full-screen one behind this sheet, with its own replay (codie, 13 Dec 2026). */
  outsideReplay?: ReturnType<typeof useReplay>;
}) {
  const { answerEarly, settings, clockOn, clockOff, wsAsks, answerWholesaler, startBreak, endBreak, answerBreak, now } = useApp();
  const ask = r.breakAsks[0];
  const canClock = isToday && !inSheet && r.status !== 'dayoff';
  const trackingOff = isToday && !settings.demo && !settings.tracking && !r.shift && r.status === 'none';
  const [fixOpen, setFixOpen] = useState(false);
  const [offOpen, setOffOpen] = useState(false);
  const trips = useMemo(() => tripsFor(r.rows, r.path), [r.rows, r.path]);
  const ownReplay = useReplay(trips);
  const replay = outsideReplay ?? ownReplay;
  const stops = useMemo(() => stopsFor(r.rows), [r.rows]);
  const sh = r.shift;
  const route = [...r.rows].reverse(); // latest on top, Home at the bottom

  const work = r.rows.filter((x) => x.kind === 'job' || x.kind === 'shed' || x.kind === 'wholesaler');
  const onRow = sh ? work.find((x) => x.arrive === sh.start.auto) ?? work[0] : undefined;
  const offRow = sh?.finish.auto != null ? work.find((x) => x.leave === sh.finish.auto) ?? work[work.length - 1] : undefined;
  const lastSite = work[work.length - 1];
  const address = useAddress(lastSite);

  const focusOn = useFocusOn();
  const onRowPress = (row: RouteRow) => {
    if (!replay.playing) {
      // Tap a place: the map glides to it (codie, 13 Dec 2026).
      if (row.lat !== undefined && row.lon !== undefined) focusOn({ lat: row.lat, lon: row.lon });
      return;
    }
    const i = stops.indexOf(row);
    if (i >= 0) replay.jumpToStop(i); // jump there, then carry on
  };

  return (
    <>
      {!inSheet && (
        <View style={s.titleRow}>
          <Text style={s.title}>{title(r.day)}</Text>
          {isToday && <ProfileButton />}
        </View>
      )}
      {r.holiday ? <Text style={s.holiday}>{r.holiday}</Text> : null}

      {r.askEarlyHome && (
        <View style={s.card}>
          <Text style={s.cardTitle}>You're home early</Text>
          <Text style={s.label}>Finishing early today?</Text>
          <View style={s.answerRow}>
            <Pressable style={s.answer} onPress={() => answerEarly(r.day, 'yes')} accessibilityRole="button">
              <Text style={s.answerText}>Yes</Text>
            </Pressable>
            <Pressable style={s.answer} onPress={() => answerEarly(r.day, 'no')} accessibilityRole="button">
              <Text style={s.answerText}>No</Text>
            </Pressable>
          </View>
        </View>
      )}

      {isToday && !inSheet && wsAsks[0] && (
        <View style={s.card}>
          <Text style={s.cardTitle}>Were you at {wsAsks[0].name}?</Text>
          <Text style={s.label}>You stopped there at {t(wsAsks[0].arrive)}. Yes saves it as a wholesaler, so stops there count as work.</Text>
          <View style={s.answerRow}>
            <Pressable style={s.answer} onPress={() => answerWholesaler(wsAsks[0].id, true)} accessibilityRole="button" accessibilityLabel={`Yes, I was at ${wsAsks[0].name}`}>
              <Text style={s.answerText}>Yes</Text>
            </Pressable>
            <Pressable style={s.answer} onPress={() => answerWholesaler(wsAsks[0].id, false)} accessibilityRole="button" accessibilityLabel="No, don't ask about this spot again">
              <Text style={s.answerText}>No</Text>
            </Pressable>
          </View>
          <Text style={s.wsNote}>No = I won't ask about this spot again.</Text>
        </View>
      )}

      {ask && !inSheet && (
        <View style={s.card}>
          <Text style={s.cardTitle}>Were you on break?</Text>
          <Text style={s.label}>
            You stopped {ask.arrive !== undefined ? t(ask.arrive) : ''}{ask.leave !== undefined ? ` – ${t(ask.leave)}` : ''}, between jobs. Yes takes it off your hours.
          </Text>
          <View style={s.answerRow}>
            <Pressable style={s.answer} onPress={() => answerBreak(r.day, ask.id, 'yes')} accessibilityRole="button" accessibilityLabel="Yes, I was on break">
              <Text style={s.answerText}>Yes</Text>
            </Pressable>
            <Pressable style={s.answer} onPress={() => answerBreak(r.day, ask.id, 'no')} accessibilityRole="button" accessibilityLabel="No, I was working">
              <Text style={s.answerText}>No</Text>
            </Pressable>
          </View>
        </View>
      )}

      <View style={s.card}>
        <Text style={s.label}>{isToday ? 'Working time today' : 'Working time'}</Text>
        <Text style={s.big} maxFontSizeMultiplier={1.2} adjustsFontSizeToFit numberOfLines={1}>{sh ? hm(r.paidMins) : '0h 0m'}</Text>
        {sh && sh.lunchMins.final > 0 && (
          <Text style={s.lunch}>
            Break –{sh.lunchMins.final} min{sh.lunchMins.source === 'you' ? ' · edited' : r.breaks.length ? '' : ' · your usual'}
          </Text>
        )}
        {sh &&
          r.breaks.map((b) => (
            <Pressable
              key={`${b.source}${b.start}`}
              disabled={b.source !== 'stop' || !b.id}
              onPress={() => b.id && answerBreak(r.day, b.id, 'no')}
              accessibilityRole={b.source === 'stop' ? 'button' : 'text'}
              accessibilityLabel={b.source === 'stop' ? `Break ${t(b.start)} to ${t(b.end)}, logged by Smoro. Tap if it wasn't a break` : undefined}
            >
              <Text style={s.breakLine}>
                {b.open ? `On break since ${t(b.start)} · ${Math.max(0, Math.round((now - b.start) / 60000))} min` : `Break ${t(b.start)} – ${t(b.end)}`}
                {b.source === 'stop' ? <Text style={s.breakUndo}>  · logged by Smoro · Not a break?</Text> : b.open ? '' : ' · you'}
                {breaks().paid ? ' · paid' : ''}
              </Text>
            </Pressable>
          ))}
        <StatusPill r={r} off={trackingOff} />
        {trackingOff && (
          <>
            <Text style={s.idle}>Automatic tracking is off. Clock on yourself, or turn it on in your profile.</Text>
            {canClock && <ClockButton kind="on" onDone={() => void clockOn()} />}
            {onTurnOn && (
              <Pressable style={s.turnOn} onPress={onTurnOn} hitSlop={10} accessibilityRole="button">
                <Text style={s.turnOnText}>Turn on automatic tracking</Text>
              </Pressable>
            )}
          </>
        )}
        {!trackingOff && !sh && isToday && r.status === 'none' && (
          <Text style={s.idle}>
            {weekday(r.day) === 0 || weekday(r.day) === 6 || r.holiday
              ? 'Working today? Smoro still counts it by itself.'
              : 'Smoro starts counting by itself when you get to work.'}
          </Text>
        )}
        {!trackingOff && !sh && canClock && r.status === 'none' && <ClockButton kind="on" onDone={() => void clockOn()} />}
        {sh && isToday && sh.finish.final === null && (
          <Text style={s.idle}>
            {r.paidMins >= overtimeAfterMins()
              ? `Full day done. Overtime so far: ${hm(r.paidMins - overtimeAfterMins())}`
              : `Full day (${hm(overtimeAfterMins())}) at ${t(fullDayAt(sh))}`}
          </Text>
        )}
        {sh && canClock && sh.finish.final === null && breaks().quick && (
          <Pressable
            style={[s.breakBtn, r.onBreak && s.breakBtnOn]}
            onPress={() => void (r.onBreak ? endBreak() : startBreak())}
            accessibilityRole="button"
            accessibilityLabel={r.onBreak ? 'End break' : 'Start break'}
          >
            <Feather name="coffee" size={20} color={r.onBreak ? colors.bg : colors.orange} />
            <Text style={[s.breakBtnText, r.onBreak && { color: colors.bg }]}>{r.onBreak ? 'End break' : 'Start break'}</Text>
          </Pressable>
        )}
        {sh && canClock && sh.finish.final === null && <ClockButton kind="off" onDone={() => void clockOff(sh.finish.auto)} />}

        {sh && (
          <>
            <View style={s.divider} />
            <View style={s.stats}>
              <Stat value={t(sh.start.final)} label="Start" edited={sh.start.source === 'you'} />
              <Stat
                value={sh.finish.final === null ? '—' : t(sh.finish.final)}
                label="Finish"
                warn={sh.finishEstimated}
                edited={sh.finish.source === 'you'}
              />
              <Stat value={rateSet() ? money(r.pay) : 'Set rate'} label="Pay est." />
            </View>
            {sh.finishEstimated && sh.finish.source !== 'you' && (
              <Text style={s.verify}>Finish needs verifying.</Text>
            )}
            {(onRow || offRow) && (
              <Text style={s.onOff}>
                {onRow ? `On at ${onRow.label}` : ''}
                {onRow && offRow ? ' · ' : ''}
                {offRow ? `Off at ${offRow.label}` : ''}
              </Text>
            )}
          </>
        )}
        {/* Actions for the day, together at the bottom of the card. */}
        <View style={s.actions}>
          {sh && (
            <Pressable style={s.fix} onPress={() => setFixOpen(true)} hitSlop={12} accessibilityRole="button">
              <Feather name="edit-2" size={20} color={colors.text} />
              <Text style={s.fixText}>Fix times</Text>
            </Pressable>
          )}
          {r.status !== 'dayoff' && (
            <Pressable style={s.fix} onPress={() => setOffOpen(true)} hitSlop={12} accessibilityRole="button">
              <Feather name="moon" size={20} color={colors.text} />
              <Text style={s.fixText}>Day off</Text>
            </Pressable>
          )}
        </View>
      </View>

      {afterWork}

      {r.status !== 'dayoff' && (!outsideReplay || lastSite) && (
        <View style={s.card}>
          {lastSite && (
            <View style={s.siteRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.label}>Last site</Text>
                <Text style={s.siteName}>{lastSite.label}</Text>
                {address && <Text style={s.address}>{address}</Text>}
              </View>
              <Pressable style={s.review} onPress={() => setFixOpen(true)} accessibilityRole="button">
                <Text style={s.reviewText}>Review / Edit</Text>
              </Pressable>
            </View>
          )}
          {!outsideReplay && <MapCard rows={r.rows} path={r.path} trips={trips} replay={replay} />}
        </View>
      )}

      <NoteCard r={r} />

      {r.status !== 'dayoff' && route.length > 0 && (
        <View style={s.card}>
          <Text style={[s.label, { marginBottom: 14 }]}>{isToday ? "Today's route" : 'Route'}</Text>
          {route.map((row, i) => (
            <Timeline key={row.id + i} row={row} first={i === 0} last={i === route.length - 1} onPress={() => onRowPress(row)} />
          ))}
        </View>
      )}

      <FixTimesSheet r={r} visible={fixOpen} onClose={() => setFixOpen(false)} />
      <DayOffSheet r={r} visible={offOpen} onClose={() => setOffOpen(false)} />
    </>
  );
}

function Stat({ value, label, edited, warn }: { value: string; label: string; edited?: boolean; warn?: boolean }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={s.statValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{value}</Text>
      <Text style={[s.statLabel, warn && { color: colors.amber, fontWeight: '700' }]} numberOfLines={1}>
        {label}
      </Text>
      {edited ? <Text style={[s.statLabel, s.edited, { marginTop: 0 }]}>edited</Text> : null}
    </View>
  );
}

/** One row of the route timeline: a dot on a vertical line, transit as a small dot on a dashed line. */
function Timeline({ row, first, last, onPress }: { row: RouteRow; first: boolean; last: boolean; onPress: () => void }) {
  const [open, setOpen] = useState(false);
  if (row.kind === 'transit') {
    return (
      <View style={s.tRow}>
        <View style={s.rail}>
          <View style={[s.railLine, s.dashed]} />
          <View style={s.transitDot} />
          <View style={[s.railLine, s.dashed]} />
        </View>
        <Text style={s.transitText}>Transit · {row.minutes >= 60 ? hm(row.minutes) : `${Math.round(row.minutes)} min`}</Text>
      </View>
    );
  }
  const current = row.leave === undefined;
  const when =
    row.arrive === undefined ? '' : current ? `${t(row.arrive)} · here now` : `${t(row.arrive)} – ${row.leave !== undefined ? t(row.leave) : ''}`;
  return (
    <Pressable style={s.tRow} onPress={onPress} accessibilityRole="button">
      <View style={s.rail}>
        <View style={[s.railLine, first && { opacity: 0 }]} />
        <View style={current ? s.dotHalo : null}>
          <View style={[s.dot, current ? s.dotCurrent : s.dotDone]} />
        </View>
        <View style={[s.railLine, last && { opacity: 0 }]} />
      </View>
      <View style={{ flex: 1, paddingVertical: 10 }}>
        <View style={s.tHead}>
          <Text style={s.tTitle} numberOfLines={1}>
            {row.label}
          </Text>
          <Pressable
            style={s.tRight}
            onPress={() => setOpen(!open)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`${row.label}, ${hm(row.minutes)}`}
            accessibilityHint={open ? 'Hides details' : 'Shows details'}
          >
            <Text style={s.tDur}>{hm(row.minutes)}</Text>
            <Feather name={open ? 'chevron-up' : 'chevron-down'} size={22} color={colors.sub} />
          </Pressable>
        </View>
        <Text style={[s.tWhen, current && s.tWhenNow]}>{when}</Text>
        {open && (
          <Text style={s.tMore}>
            {row.kind === 'job' ? 'Job' : row.kind === 'break' ? (row.breakState === 'ask' ? 'Possible break' : 'Break, taken off your hours') : row.kind === 'wholesaler' ? 'Supplier' : row.kind === 'shed' ? 'Your base' : 'Home'}
            {row.leaveEstimated ? ' · leave time is an estimate' : ''}
            {row.labelEdited ? ' · edited' : ''}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  wsNote: { fontSize: 13, color: colors.sub, marginTop: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 20, marginBottom: 16, gap: 12 },
  verify: { color: colors.amber, fontSize: 15, fontWeight: '700', marginTop: 10 },
  title: { flex: 1, fontSize: 26, lineHeight: 31, fontWeight: '900', color: colors.text, letterSpacing: -0.5 },
  holiday: { marginHorizontal: 20, marginTop: -8, marginBottom: 12, color: colors.orange, fontWeight: '700', fontSize: 15 },
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 22, marginHorizontal: 16, marginBottom: 16, borderWidth: 1, borderColor: colors.line },
  cardTitle: { fontSize: 22, fontWeight: '800', color: colors.text, marginBottom: 4 },
  label: { fontSize: 17, fontWeight: '600', color: colors.sub },
  big: { fontSize: 64, fontWeight: '900', color: colors.orange, letterSpacing: -1, marginTop: 4 },
  turnOn: { marginTop: 12, alignSelf: 'center' },
  turnOnText: { color: colors.orange, fontSize: 16, fontWeight: '700' },
  idle: { fontSize: 16, color: colors.sub, marginTop: 12, lineHeight: 22 },
  lunch: { fontSize: 19, color: colors.sub, marginTop: 2 },
  statusPill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', backgroundColor: colors.pill, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, marginTop: 16, gap: 8 },
  statusDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.orange },
  statusText: { color: colors.text, fontSize: 17, fontWeight: '700' },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: 20 },
  stats: { flexDirection: 'row', gap: 8 },
  statValue: { fontSize: 20, fontWeight: '900', color: colors.text },
  statLabel: { fontSize: 17, color: colors.sub, marginTop: 4 },
  edited: { color: colors.orange, fontWeight: '700' },
  onOff: { fontSize: 17, color: colors.sub, marginTop: 14 },
  actions: { flexDirection: 'row', gap: 28, marginTop: 20 },
  fix: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  fixText: { fontSize: 19, fontWeight: '700', color: colors.text },
  answerRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  breakLine: { fontSize: 15, color: colors.sub, marginTop: 6 },
  breakUndo: { color: colors.orange, fontWeight: '700' },
  breakBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 14, height: 50, borderRadius: 16, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.pill },
  breakBtnOn: { backgroundColor: colors.orange, borderColor: colors.orange },
  breakBtnText: { color: colors.orange, fontSize: 17, fontWeight: '800' },
  answer: { flex: 1, backgroundColor: colors.pill, borderRadius: 18, paddingVertical: 14, alignItems: 'center' },
  answerText: { color: colors.orange, fontSize: 18, fontWeight: '800' },
  siteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 18 },
  siteName: { fontSize: 30, fontWeight: '900', color: colors.text, marginTop: 4 },
  address: { fontSize: 18, color: colors.sub, marginTop: 6, lineHeight: 24 },
  review: { backgroundColor: colors.pill, borderRadius: 30, paddingHorizontal: 18, paddingVertical: 12 },
  reviewText: { color: colors.orange, fontSize: 17, fontWeight: '800' },
  tRow: { flexDirection: 'row', alignItems: 'stretch' },
  rail: { width: 44, alignItems: 'center' },
  railLine: { flex: 1, width: 2, backgroundColor: colors.line },
  dashed: { backgroundColor: 'transparent', borderLeftWidth: 2, borderColor: colors.route, borderStyle: 'dashed' },
  dot: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.orange },
  dotDone: { borderWidth: 3, borderColor: '#FFFFFF' },
  dotCurrent: { borderWidth: 4, borderColor: colors.black },
  dotHalo: { padding: 6, borderRadius: 24, backgroundColor: colors.pill },
  transitDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.orange, marginVertical: 2 },
  transitText: { flex: 1, alignSelf: 'center', fontSize: 17, fontWeight: '600', color: colors.sub, paddingVertical: 14 },
  tHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tTitle: { fontSize: 24, fontWeight: '800', color: colors.text, flexShrink: 1 },
  tWhenNow: { color: colors.orange, fontWeight: '600' },
  tRight: { flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 'auto' },
  tDur: { fontSize: 20, fontWeight: '800', color: colors.text },
  tWhen: { fontSize: 18, color: colors.sub, marginTop: 4 },
  tMore: { fontSize: 15, color: colors.sub, marginTop: 6 },
});
