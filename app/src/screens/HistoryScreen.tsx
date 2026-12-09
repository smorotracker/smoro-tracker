import { TAB_BAR_SPACE } from '../components/TabBar';
import { Feather } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DayView } from '../components/DayView';
import { Sheet } from '../components/Sheet';
import { Card, Pill, SectionTitle } from '../components/ui';
import { summariseWeek, timesheetText } from '../engine/week';
import { shareText } from '../services/share';
import { useTotals } from '../state/useTotals';
import { useWeek } from '../state/useWeek';
import { WeekCard } from '../components/WeekCard';
import { PayslipCard } from '../components/PayslipCard';
import { MonthView } from '../components/MonthView';
import { FREE_HISTORY_DAYS, ProSheet } from '../components/ProSheet';
import { PdfSheet } from '../components/PdfSheet';
import { addDays, DAY_SHORT, dateNum, fmtDayLong, fmtDayShort, fmtMins, fmtTime, payWeekStart, weekday } from '../engine/time';
import { DayResult } from '../engine/types';
import { useApp, useDay } from '../state/AppState';
import { colors, hm } from '../theme';

// One Thu–Wed pay week at a time, no limit either way.
// Swipe left = last week. Swipe right = next week (Codie's directions).

export function HistoryScreen() {
  const { today, settings } = useApp();
  const [proOpen, setProOpen] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);
  const [offset, setOffset] = useState(0); // 0 = this week
  const [openKey, setOpenKey] = useState<string | null>(null);
  const setOpenDay = (d: DayResult | null) => setOpenKey(d ? d.day : null);
  const [mode, setMode] = useState<'week' | 'month'>('week');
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

  const go = (d: number) => {
    slide.setValue(d < 0 ? -60 : 60);
    setOffset((o) => o + d);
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
  const locked = !settings.pro && addDays(start, 6) < addDays(today, -FREE_HISTORY_DAYS);
  const label = offset === 0 ? 'This week' : offset === -1 ? 'Last week' : offset === 1 ? 'Next week' : '';

  return (
    <View style={{ flex: 1 }} {...(mode === 'week' ? pan.panHandlers : {})}>
      <ScrollView contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE }}>
        <View style={[s.header, s.headRow]}>
          <Text style={s.h1}>History</Text>
          <View style={s.seg}>
            {(['week', 'month'] as const).map((m) => (
              <Pressable key={m} onPress={() => setMode(m)} style={[s.segBtn, mode === m && s.segOn]} accessibilityRole="button">
                <Text style={[s.segText, mode === m && { color: colors.bg }]}>{m === 'week' ? 'Week' : 'Month'}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {mode === 'month' && (
          <>
            <MonthView onOpenDay={setOpenDay} onLocked={() => setProOpen(true)} />
            <SectionTitle>Totals</SectionTitle>
            <TotalsCard />
          </>
        )}

        {mode === 'week' && (
        <>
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
          {locked ? (
            <ProLock onOpen={() => setProOpen(true)} />
          ) : !days ? (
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
              {!future && week && week.daysWorked > 0 && (
                <View style={s.sendRow}>
                  <Pressable style={({ pressed }) => [s.send, { flex: 1, marginHorizontal: 0, marginBottom: 0 }, pressed && { opacity: 0.8 }]} onPress={send} accessibilityRole="button">
                    <Feather name="share" size={20} color={colors.bg} />
                    <Text style={s.sendText}>Send timesheet</Text>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [s.pdf, pressed && { opacity: 0.8 }]}
                    onPress={() => (settings.pro ? setPdfOpen(true) : setProOpen(true))}
                    accessibilityRole="button"
                    accessibilityLabel="PDF timesheet or invoice"
                  >
                    <Feather name="file-text" size={20} color={colors.orange} />
                    <Text style={s.pdfText}>PDF</Text>
                    {!settings.pro && <Text style={s.lockTag}>PRO</Text>}
                  </Pressable>
                </View>
              )}
              {shareMsg ? <Text style={s.hint}>{shareMsg}</Text> : null}
              {!future && week && days && week.daysWorked > 0 &&
                (settings.pro ? (
                  <PayslipCard w={week} days={days} />
                ) : (
                  <Pressable style={({ pressed }) => [s.locked, pressed && { opacity: 0.85 }]} onPress={() => setProOpen(true)} accessibilityRole="button">
                    <Text style={s.lockTag}>PRO</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={s.lockTitle}>Payslip check</Text>
                      <Text style={s.small}>See if you were paid for every hour, and ask for back pay.</Text>
                    </View>
                    <Feather name="chevron-right" size={20} color={colors.sub} />
                  </Pressable>
                ))}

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

              <SectionTitle>Totals</SectionTitle>
              <TotalsCard />
            </>
          )}
        </Animated.View>
        </>
        )}
      </ScrollView>

      <ProSheet visible={proOpen} onClose={() => setProOpen(false)} />
      {days && <PdfSheet days={days} visible={pdfOpen} onClose={() => setPdfOpen(false)} />}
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
  return r ? <DayView r={r} isToday={day === today} inSheet /> : <ActivityIndicator style={{ marginTop: 30 }} color={colors.orange} />;
}

/** Older than the free 3 months: kept on the phone, shown with Pro. */
export function ProLock({ onOpen }: { onOpen: () => void }) {
  return (
    <Pressable style={({ pressed }) => [s.lockCard, pressed && { opacity: 0.85 }]} onPress={onOpen} accessibilityRole="button">
      <Feather name="lock" size={28} color={colors.orange} />
      <Text style={s.lockTitle}>Older than 3 months</Text>
      <Text style={[s.small, { textAlign: 'center' }]}>Your hours are still saved on your phone. Pro shows all of your History.</Text>
      <Text style={s.lockTag}>SEE PRO</Text>
    </Pressable>
  );
}

function TotalsCard() {
  const t = useTotals();
  if (!t) return <ActivityIndicator style={{ marginVertical: 20 }} color={colors.orange} />;
  return (
    <Card>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ flex: 1 }}>
          <Text style={s.big} maxFontSizeMultiplier={1.2} adjustsFontSizeToFit numberOfLines={1}>{hm(t.month.mins)}</Text>
          <Text style={s.small}>This month · {t.month.days} days</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.big} maxFontSizeMultiplier={1.2} adjustsFontSizeToFit numberOfLines={1}>{hm(t.year.mins)}</Text>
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
      <View style={s.totalsRow}>
        <Text style={s.small}>Pay this year (est.)</Text>
        <Text style={s.totalsVal}>${Math.round(t.year.pay).toLocaleString('en-AU')}</Text>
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
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  seg: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: 999, padding: 4, borderWidth: 1, borderColor: colors.line },
  segBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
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
  sendRow: { flexDirection: 'row', gap: 10, marginHorizontal: 16, marginBottom: 14 },
  pdf: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: 18, paddingHorizontal: 16, height: 54, borderWidth: 1, borderColor: colors.line },
  pdfText: { color: colors.text, fontSize: 17, fontWeight: '800' },
  lockCard: { alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: 28, padding: 28, marginHorizontal: 16, marginBottom: 14, borderWidth: 1, borderColor: colors.line },
  locked: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 28, padding: 18, marginHorizontal: 16, marginBottom: 14, borderWidth: 1, borderColor: colors.line },
  lockTag: { color: colors.bg, backgroundColor: colors.orange, fontWeight: '900', fontSize: 12, borderRadius: 7, paddingHorizontal: 7, paddingVertical: 2, overflow: 'hidden' },
  lockTitle: { fontSize: 17, fontWeight: '800', color: colors.text },
  hint: { fontSize: 14, color: colors.sub, textAlign: 'center', marginTop: 4, marginBottom: 14 },
});
