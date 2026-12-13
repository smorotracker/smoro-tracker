import { Feather } from '@expo/vector-icons';
import { Body } from '../components/HomeSheet';
import { useMapReplay, useShowDayOnMap } from '../components/MapShell';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, PanResponder, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { DayView } from '../components/DayView';
import { Sheet } from '../components/Sheet';
import { Card, Pill, SectionTitle } from '../components/ui';
import { summariseWeek, timesheetText } from '../engine/week';
import { shareText } from '../services/share';
import { useTotals } from '../state/useTotals';
import { useWeek } from '../state/useWeek';
import { WeekCard } from '../components/WeekCard';
import { HoursCheckCard } from '../components/HoursCheckCard';
import { MonthView } from '../components/MonthView';
import { PayScreen } from './PayScreen';
import { addDays, DAY_SHORT, dateNum, fmtDayLong, fmtDayShort, fmtMins, fmtTime, payWeekStart, weekday } from '../engine/time';
import { DayResult } from '../engine/types';
import { useApp, useDay } from '../state/AppState';
import { clock, colors, hm } from '../theme';

// One Thu–Wed pay week at a time, no limit either way.
// Swipe left = last week. Swipe right = next week (Codie's directions).

export function HistoryScreen() {
  const { today } = useApp();
  const [offset, setOffset] = useState(0); // 0 = this week
  const [openKey, setOpenKey] = useState<string | null>(null);
  const setOpenDay = (d: DayResult | null) => setOpenKey(d ? d.day : null);
  const [mode, setMode] = useState<'week' | 'month' | 'pay'>('week');
  const slide = useRef(new Animated.Value(0)).current;

  const start = addDays(payWeekStart(today), offset * 7);

  const days = useWeek(start);
  const week = useMemo(() => (days ? summariseWeek(days, today) : null), [days, today]);
  const [shareMsg, setShareMsg] = useState('');
  useEffect(() => setShareMsg(''), [start]);

  const send = async () => {
    if (!days) return;
    const r = await shareText(timesheetText(days, today), 'Timesheet');
    setShareMsg(r === 'copied' ? 'Copied. Paste it in a text or email.' : r === 'failed' ? "Couldn't share. Try again." : '');
  };

  const reduceMotion = useRef(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((r) => (reduceMotion.current = r))
      .catch(() => {});
  }, []);

  const go = (d: number) => {
    setOffset((o) => o + d);
    if (reduceMotion.current) return;
    slide.setValue(d < 0 ? -60 : 60);
    Animated.spring(slide, { toValue: 0, useNativeDriver: true, speed: 20, bounciness: 4 }).start();
  };
  const goRef = useRef(go);
  goRef.current = go;

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 20 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderRelease: (_, g) => {
        if (g.dx < -50) goRef.current(-1); // swipe left = last week
        else if (g.dx > 50) goRef.current(1); // swipe right = next week
      },
    }),
  ).current;

  const future = start > today;
  const label = offset === 0 ? 'This week' : offset === -1 ? 'Last week' : offset === 1 ? 'Next week' : '';

  return (
    <View style={{ flex: 1 }} {...(mode === 'week' ? pan.panHandlers : {})}>
      <Body>
        <View style={[s.header, s.headRow]}>
          <Text style={s.h1}>History</Text>
          <View style={s.seg}>
            {(['week', 'month', 'pay'] as const).map((m) => (
              <Pressable key={m} onPress={() => setMode(m)} style={[s.segBtn, mode === m && s.segOn]} accessibilityRole="button">
                <Text style={[s.segText, mode === m && { color: colors.bg }]}>{m === 'week' ? 'Week' : m === 'month' ? 'Month' : 'Pay'}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {mode === 'pay' && <PayScreen embedded />}

        {mode === 'month' && (
          <>
            <MonthView onOpenDay={setOpenDay} />
            <SectionTitle>Totals</SectionTitle>
            <TotalsCard />
          </>
        )}

        {mode === 'week' && (
        <>
        <View style={s.weekNav}>
          <Pressable onPress={() => go(-1)} hitSlop={12} style={s.arrow} accessibilityLabel="Last week" accessibilityRole="button">
            <Text style={s.arrowText}>‹</Text>
          </Pressable>
          <View style={{ alignItems: 'center' }}>
            <Text style={s.weekLabel}>
              {fmtDayShort(start)} – {fmtDayShort(addDays(start, 6))}
            </Text>
            <Text style={s.small}>{label || ' '}</Text>
          </View>
          <Pressable onPress={() => go(1)} hitSlop={12} style={s.arrow} accessibilityLabel="Next week" accessibilityRole="button">
            <Text style={s.arrowText}>›</Text>
          </Pressable>
        </View>

        <Animated.View style={{ transform: [{ translateX: slide }] }}>
          {!days ? (
            <ActivityIndicator style={{ marginTop: 40 }} />
          ) : (
            <>
              {future ? (
                <Card>
                  <Text style={s.small}>This week hasn't started yet.</Text>
                </Card>
              ) : (
                week && (
                  <WeekCard
                    w={week}
                    title={label || 'Week total'}
                    onDay={(day) => {
                      const d = days.find((x) => x.day === day);
                      if (d) setOpenDay(d);
                    }}
                  />
                )
              )}
              {!future && week && <HoursCheckCard days={days} week={week} onOpenDay={(day) => setOpenKey(day)} />}
              {!future && week && week.daysWorked > 0 && (
                <Pressable style={({ pressed }) => [s.send, pressed && { opacity: 0.8 }]} onPress={send} accessibilityRole="button">
                  <Feather name="share" size={20} color={colors.bg} />
                  <Text style={s.sendText}>Send timesheet</Text>
                </Pressable>
              )}
              {shareMsg ? <Text style={s.hint}>{shareMsg}</Text> : null}

              <SectionTitle>Days</SectionTitle>
              <Card style={{ paddingVertical: 4 }}>
                {days.map((d, i) => (
                  <DayRow
                    key={d.day}
                    d={d}
                    isToday={d.day === today}
                    isFuture={d.day > today}
                    last={i === days.length - 1}
                    onPress={() => d.day <= today && setOpenDay(d)}
                  />
                ))}
              </Card>
              <Text style={s.hint}>Swipe to change week</Text>
            </>
          )}
        </Animated.View>
        </>
        )}
      </Body>

      <Sheet visible={!!openKey} title={openKey ? fmtDayLong(openKey) : ''} onClose={() => setOpenKey(null)}>
        {openKey && <OpenDay day={openKey} />}
      </Sheet>
    </View>
  );
}

/** The day in the sheet, loaded fresh so edits show straight away. */
function OpenDay({ day }: { day: string }) {
  const { today } = useApp();
  const r = useDay(day);
  useShowDayOnMap(day); // the map above shows this day while it's open
  const replay = useMapReplay();
  return r ? <DayView r={r} isToday={day === today} inSheet outsideReplay={replay ?? undefined} /> : <ActivityIndicator style={{ marginTop: 30 }} color={colors.orange} />;
}

function TotalsCard() {
  const t = useTotals();
  // Small phones (SE): two big numbers side by side need a smaller size or "814h 54m" gets cut.
  const big = [s.big, useWindowDimensions().width < 400 && { fontSize: 26 }];
  if (!t) return <ActivityIndicator style={{ marginVertical: 20 }} color={colors.orange} />;
  return (
    <Card>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ flex: 1 }}>
          <Text style={big} maxFontSizeMultiplier={1.2} adjustsFontSizeToFit numberOfLines={1}>{hm(t.month.mins)}</Text>
          <Text style={s.small}>This month · {t.month.days} days</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={big} maxFontSizeMultiplier={1.2} adjustsFontSizeToFit numberOfLines={1}>{hm(t.year.mins)}</Text>
          <Text style={s.small}>Since {fmtDayShort(t.fyStart)} · {t.year.days} days</Text>
        </View>
      </View>
      <View style={s.totalsRow}>
        <Text style={s.small}>Average week</Text>
        <Text style={s.totalsVal}>{hm(t.weeklyAvgMins)}</Text>
      </View>
      <View style={s.totalsRow}>
        <Text style={s.small}>Overtime this year</Text>
        <Text style={s.totalsVal}>{hm(t.year.overtimeMins)}</Text>
      </View>
    </Card>
  );
}

function DayRow({ d, isToday, isFuture, last, onPress }: { d: DayResult; isToday: boolean; isFuture: boolean; last: boolean; onPress: () => void }) {
  const wd = weekday(d.day);
  const weekend = wd === 0 || wd === 6;
  const dim = weekend || isFuture;
  const sh = d.shift;
  let sub = '';
  if (sh) sub = `${clock(fmtTime(sh.start.final))} – ${sh.finish.final === null ? 'now' : clock(fmtTime(sh.finish.final))}`;
  else if (d.holiday) sub = d.holiday;
  else if (weekend) sub = 'Weekend';
  else if (!d.dayOff && !isFuture && !isToday) sub = 'Nothing tracked';

  const edited =
    sh && (sh.start.source === 'you' || sh.finish.source === 'you' || sh.lunchMins.source === 'you' || d.rows.some((r) => r.labelEdited));

  return (
    <Pressable onPress={onPress} style={[s.row, !last && s.divider]} accessibilityRole="button">
      <View style={s.dateBox}>
        <Text style={[s.dayName, dim && { color: colors.sub }]}>{DAY_SHORT[wd]}</Text>
        <Text style={[s.dayNum, dim && { color: colors.sub }]}>{dateNum(d.day)}</Text>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        {sub ? <Text style={[s.times, !sh && { color: colors.sub, fontWeight: '600' }]}>{sub}</Text> : null}
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          {isToday && <Pill text="Today" tone="green" />}
          {sh?.finishEstimated && <Pill text="Needs verifying" tone="amber" />}
          {edited && <Pill text="edited" tone="grey" />}
          {sh && d.holiday && <Pill text={d.holiday} tone="grey" />}
        </View>
      </View>
      {sh && !isFuture ? (
        <Text style={s.hours}>{fmtMins(d.paidMins)}</Text>
      ) : d.dayOff ? (
        <Pill text={d.dayOff.note} tone="orange" />
      ) : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 6 },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 },
  seg: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: 999, padding: 4, borderWidth: 1, borderColor: colors.line },
  segBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
  segOn: { backgroundColor: colors.orange },
  segText: { fontSize: 15, fontWeight: '800', color: colors.sub },
  h1: { fontSize: 34, fontWeight: '800', color: colors.text },
  weekNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 16, marginBottom: 12 },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontSize: 36, color: colors.orange, fontWeight: '600', marginTop: -4 },
  weekLabel: { fontSize: 20, fontWeight: '800', color: colors.text },
  small: { fontSize: 14, color: colors.sub },
  big: { fontSize: 32, fontWeight: '800', color: colors.text },
  payRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  payValue: { fontSize: 22, fontWeight: '800', color: colors.text },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 14 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.silver },
  dateBox: { width: 44, alignItems: 'center' },
  dayName: { fontSize: 13, fontWeight: '700', color: colors.orange, textTransform: 'uppercase' },
  dayNum: { fontSize: 22, fontWeight: '800', color: colors.text },
  times: { fontSize: 16, fontWeight: '600', color: colors.text },
  hours: { fontSize: 18, fontWeight: '800', color: colors.text },
  send: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: colors.orange, borderRadius: 18, height: 54, marginHorizontal: 16, marginBottom: 14 },
  sendText: { color: colors.bg, fontSize: 18, fontWeight: '800' },
  totalsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.silver },
  totalsVal: { fontSize: 17, fontWeight: '800', color: colors.text },
  hint: { fontSize: 14, color: colors.sub, textAlign: 'center', marginTop: 4, marginBottom: 14 },
});
