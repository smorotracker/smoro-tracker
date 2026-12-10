import { Feather } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PayslipCard } from '../components/PayslipCard';
import { LogbookSheet } from '../components/LogbookSheet';
import { PdfSheet } from '../components/PdfSheet';
import { PRO_PRICE_SHORT, ProSheet } from '../components/ProSheet';
import { TAB_BAR_SPACE } from '../components/TabBar';
import { Card, SectionTitle } from '../components/ui';
import { taxTime, weeklyTakeHome } from '../engine/tax';
import { addDays, fmtDayShort, payWeekStart } from '../engine/time';
import { summariseWeek } from '../engine/week';
import { shareTaxPack } from '../services/taxPack';
import { useApp } from '../state/AppState';
import { useOpenProfile } from '../state/nav';
import { rateSet } from '../engine/rates';
import { useTotals } from '../state/useTotals';
import { useWeek } from '../state/useWeek';
import { colors, hm } from '../theme';

// Pay: what your tracked hours should pay, and checking you got it.
// The estimate is free. Checking a payslip, PDFs and tax are Pro.

const money = (n: number) => `$${Math.round(n).toLocaleString('en-AU')}`;

export function PayScreen({ embedded }: { embedded?: boolean } = {}) {
  const { today, settings } = useApp();
  const pro = settings.pro;
  const openProfile = useOpenProfile();
  // Payslips are for weeks that have finished, so open on last week until this week has work in it.
  const thisWeek = useWeek(payWeekStart(today));
  const thisWorked = thisWeek ? thisWeek.some((d) => d.shift && d.day <= today) : null;
  const [picked, setPicked] = useState<number | null>(null);
  const offset = picked ?? (thisWorked === false ? -1 : 0);
  const setOffset = (f: (o: number) => number) => setPicked(f(offset));
  const [proOpen, setProOpen] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);
  const [packMsg, setPackMsg] = useState('');
  const [logOpen, setLogOpen] = useState(false);
  const start = addDays(payWeekStart(today), offset * 7);
  const days = useWeek(start);
  const w = useMemo(() => (days ? summariseWeek(days, today) : null), [days, today]);
  const t = useTotals();
  const tax = t ? taxTime(t.year.pay, t.weeksTracked) : null;
  const empty = !!t && t.year.days === 0 && !!w && w.daysWorked === 0;
  const label = offset === 0 ? 'This pay week' : offset === -1 ? 'Last pay week' : `${fmtDayShort(start)} – ${fmtDayShort(addDays(start, 6))}`;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingBottom: embedded ? 0 : TAB_BAR_SPACE }} scrollEnabled={!embedded}>
        {!embedded && (
          <View style={s.header}>
            <Text style={s.h1}>Pay</Text>
          </View>
        )}

        <View style={s.weekNav}>
          <Pressable onPress={() => setOffset((o) => o - 1)} hitSlop={12} style={s.arrow} accessibilityLabel="Last week" accessibilityRole="button">
            <Text style={s.arrowText}>‹</Text>
          </Pressable>
          <View style={{ alignItems: 'center' }}>
            <Text style={s.weekLabel}>{label}</Text>
            <Text style={s.small}>
              {fmtDayShort(start)} – {fmtDayShort(addDays(start, 6))}
            </Text>
          </View>
          <Pressable onPress={() => setOffset((o) => Math.min(0, o + 1))} hitSlop={12} style={[s.arrow, offset === 0 && { opacity: 0.3 }]} accessibilityLabel="Next week" accessibilityRole="button">
            <Text style={s.arrowText}>›</Text>
          </Pressable>
        </View>

        {!rateSet() && (
          <Pressable onPress={openProfile} accessibilityRole="button">
            <Card>
              <Text style={s.label}>Add your pay rate</Text>
              <Text style={[s.small, { marginTop: 8, lineHeight: 21 }]}>Smoro shows your pay once it knows your hourly rate. Find it on your payslip, then add it in Profile › Pay.</Text>
              <Text style={[s.actionTitle, { color: colors.orange, marginTop: 10 }]}>Open Profile ›</Text>
            </Card>
          </Pressable>
        )}
        {empty ? (
          <Card>
            <Text style={s.label}>No pay to show yet</Text>
            <Text style={[s.small, { marginTop: 8, lineHeight: 21 }]}>After your first tracked work day, Smoro shows what you should be paid each week and for the year.</Text>
          </Card>
        ) : !w || !days ? (
          <ActivityIndicator style={{ marginTop: 40 }} color={colors.orange} />
        ) : (
          <>
            <Card>
              <Text style={s.label}>Should be paid (before tax)</Text>
              <Text style={s.big}>{money(w.pay)}</Text>
              <View style={s.rows}>
                <Line k="Paid hours" v={hm(w.paidMins)} />
                <Line k="Overtime" v={hm(w.overtimeMins)} />
                <Line k="Days worked" v={String(w.daysWorked)} />
                <Line k="Take-home (about)" v={money(weeklyTakeHome(w.pay))} last />
              </View>
            </Card>

            {w.daysWorked > 0 &&
              (pro ? (
                <>
                  <PayslipCard w={w} days={days} />
                  <ActionRow icon="file-text" title="PDF timesheet" sub="Or an invoice. Print, email or send to your boss" onPress={() => setPdfOpen(true)} />
                </>
              ) : (
                <>
                  <ActionRow pro icon="check-circle" title="Check your payslip" sub="Paid for every hour? If not, ask for back pay." onPress={() => setProOpen(true)} />
                  <ActionRow pro icon="file-text" title="PDF timesheet" sub="Or an invoice. Print, email or send to your boss" onPress={() => setProOpen(true)} />
                </>
              ))}
          </>
        )}

        {!empty && <SectionTitle>This financial year</SectionTitle>}
        {empty ? null : !t ? (
          <ActivityIndicator style={{ marginVertical: 20 }} color={colors.orange} />
        ) : (
          <Card>
            <Text style={s.label}>Since {fmtDayShort(t.fyStart)}</Text>
            <Text style={s.big}>{money(t.year.pay)}</Text>
            <View style={s.rows}>
              <Line k="Hours" v={hm(t.year.mins)} />
              <Line k="Overtime" v={hm(t.year.overtimeMins)} />
              {pro && tax ? <Line k="Tax for the year (about)" v={money(tax.tax)} last /> : <Line k="Average week" v={money(t.weeklyAvgPay)} last />}
            </View>
          </Card>
        )}
        {!empty && <ActionRow
          pro={!pro}
          icon="briefcase"
          title="Tax time pack"
          sub="Hours, pay and work km for the year, as a PDF"
          onPress={async () => {
            if (!pro) return setProOpen(true);
            setPackMsg('Making your tax time pack…');
            const r = await shareTaxPack(settings, today);
            setPackMsg(r === 'failed' ? "Couldn't make it. Try again." : '');
          }}
        />}
        {packMsg ? <Text style={s.msg}>{packMsg}</Text> : null}
        {!empty && (
          <ActionRow
            pro={!pro}
            icon="truck"
            title="Car logbook"
            sub="12 weeks of work trips for the ATO, filled in for you"
            onPress={() => (pro ? setLogOpen(true) : setProOpen(true))}
          />
        )}

        {!pro && (
          <Pressable style={({ pressed }) => [s.proBar, pressed && { opacity: 0.85 }]} onPress={() => setProOpen(true)} accessibilityRole="button">
            <Text style={s.proBarText}>Smoro Pro · {PRO_PRICE_SHORT}</Text>
            <Feather name="chevron-right" size={20} color={colors.bg} />
          </Pressable>
        )}
        <Text style={s.foot}>Estimates from your tracked hours and pay rate. Tax is a rough guess for an Australian resident.</Text>
      </ScrollView>

      <ProSheet visible={proOpen} onClose={() => setProOpen(false)} />
      <LogbookSheet visible={logOpen} onClose={() => setLogOpen(false)} />
      {days && <PdfSheet days={days} visible={pdfOpen} onClose={() => setPdfOpen(false)} />}
    </View>
  );
}

function Line({ k, v, last }: { k: string; v: string; last?: boolean }) {
  return (
    <View style={[s.line, !last && s.divider]}>
      <Text style={s.small}>{k}</Text>
      <Text style={s.val}>{v}</Text>
    </View>
  );
}

function ActionRow({ icon, title, sub, onPress, pro }: { icon: keyof typeof Feather.glyphMap; title: string; sub: string; onPress: () => void; pro?: boolean }) {
  return (
    <Pressable style={({ pressed }) => [s.action, pressed && { opacity: 0.85 }]} onPress={onPress} accessibilityRole="button">
      <View style={s.icon}>
        <Feather name={icon} size={20} color={colors.orange} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.actionTitle}>{title}</Text>
        <Text style={s.small}>{sub}</Text>
      </View>
      {pro ? <Text style={s.proTag}>PRO</Text> : <Feather name="chevron-right" size={20} color={colors.sub} />}
    </Pressable>
  );
}

const s = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 6 },
  h1: { fontSize: 34, fontWeight: '800', color: colors.text },
  weekNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 16, marginBottom: 12 },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontSize: 36, color: colors.orange, fontWeight: '600', marginTop: -4 },
  weekLabel: { fontSize: 20, fontWeight: '800', color: colors.text },
  label: { fontSize: 15, fontWeight: '700', color: colors.sub },
  big: { fontSize: 40, fontWeight: '800', color: colors.text, marginTop: 4 },
  small: { fontSize: 14, color: colors.sub },
  rows: { marginTop: 10 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 11 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.silver },
  val: { fontSize: 17, fontWeight: '800', color: colors.text },
  action: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 24, padding: 16, marginHorizontal: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.line },
  icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.pill, alignItems: 'center', justifyContent: 'center' },
  actionTitle: { fontSize: 17, fontWeight: '800', color: colors.text, marginBottom: 2 },
  proTag: { color: colors.bg, backgroundColor: colors.orange, fontWeight: '900', fontSize: 12, borderRadius: 7, paddingHorizontal: 7, paddingVertical: 2, overflow: 'hidden' },
  proBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.orange, borderRadius: 18, height: 54, marginHorizontal: 16, marginTop: 4 },
  proBarText: { color: colors.bg, fontSize: 17, fontWeight: '800' },
  msg: { color: colors.orange, fontSize: 15, marginHorizontal: 20, marginBottom: 8, fontWeight: '600' },
  foot: { fontSize: 13, color: colors.sub, marginHorizontal: 22, marginTop: 14, lineHeight: 19 },
});
