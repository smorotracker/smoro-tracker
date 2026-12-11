// Weekly "Hours check": anything odd in this pay week, in plain words, with a one-tap fix.
// Plain rules (engine/hoursCheck.ts). No AI, nothing leaves the phone.
import { Feather } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Finding, hoursCheck } from '../engine/hoursCheck';
import { backPayMessage } from '../engine/payslip';
import { DayResult } from '../engine/types';
import { WeekSummary } from '../engine/week';
import { shareText } from '../services/share';
import { makeStore } from '../services/store';
import { useApp } from '../state/AppState';
import { colors, radius } from '../theme';
import { ProSheet } from './ProSheet';
import { breaks } from '../engine/breaks';

const ICON: Record<Finding['kind'], keyof typeof Feather.glyphMap> = {
  noClockOff: 'clock',
  estimated: 'help-circle',
  short: 'minimize-2',
  long: 'maximize-2',
  noBreak: 'coffee',
  twoBreaks: 'coffee',
  longBreak: 'coffee',
  wholesaler: 'shopping-cart',
  payslip: 'file-text',
};

/** Compact = one line for the Workday screen that opens History. */
export function HoursCheckCard({ days, week, onOpenDay, compact, onOpen }: { days: DayResult[]; week: WeekSummary; onOpenDay?: (day: string) => void; compact?: boolean; onOpen?: () => void }) {
  const { settings, version, today, wsAsks, answerWholesaler, setField } = useApp();
  const [payslipHours, setPayslipHours] = useState<number | null>(null);
  const [proOpen, setProOpen] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    let live = true;
    void makeStore(settings.demo)
      .getPayslip(week.start)
      .then((h) => live && setPayslipHours(h));
    return () => {
      live = false;
    };
  }, [week.start, settings.demo, version]);

  const res = useMemo(
    () => hoursCheck(days, today, { week, payslipHours, wholesalerQuestions: wsAsks.length }),
    [days, today, week, payslipHours, wsAsks.length],
  );
  if (!res.daysChecked && !res.findings.length) return null;
  const n = res.findings.length;

  if (compact) {
    if (!n) return null;
    return (
      <Pressable style={({ pressed }) => [s.compact, pressed && { opacity: 0.8 }]} onPress={onOpen} accessibilityRole="button">
        <Feather name="alert-circle" size={18} color={colors.amber} />
        <Text style={s.compactText}>Hours check: {n === 1 ? '1 thing' : `${n} things`} to look at</Text>
        <Feather name="chevron-right" size={18} color={colors.sub} />
      </Pressable>
    );
  }

  const fix = async (f: Finding) => {
    setMsg('');
    if (f.fix === 'openDay' && f.day) onOpenDay?.(f.day);
    if (f.fix === 'addLunch' && f.day) {
      const d = days.find((x) => x.day === f.day);
      if (d?.shift) await setField(f.day, 'lunchMins', breaks().mins || 30, d.shift.lunchMins.auto);
    }
    if (f.fix === 'backPay' && res.payslip) {
      if (!settings.pro) return setProOpen(true);
      const r = await shareText(backPayMessage(days, week.start, res.payslip), 'Back pay request');
      if (r === 'copied') setMsg('Message copied. Paste it in a text or email to your boss.');
    }
  };
  const label = (f: Finding) => (f.fix === 'openDay' ? 'Check' : f.fix === 'addLunch' ? 'Add 30 min' : f.fix === 'backPay' ? 'Ask for back pay' : '');

  return (
    <View style={s.card}>
      <View style={s.head}>
        <Text style={s.title}>Hours check</Text>
        <Feather name={n ? 'alert-circle' : 'check-circle'} size={20} color={n ? colors.amber : colors.orange} />
      </View>
      {!n ? (
        <Text style={s.ok}>All {res.daysChecked} day{res.daysChecked === 1 ? '' : 's'} look right.</Text>
      ) : (
        res.findings.map((f, i) => (
          <View key={`${f.kind}-${f.day ?? i}`} style={[s.item, i > 0 && s.divider]}>
            <Feather name={ICON[f.kind]} size={18} color={colors.amber} style={{ marginTop: 2 }} />
            <View style={{ flex: 1 }}>
              <Text style={s.itemTitle}>{f.title}</Text>
              <Text style={s.itemText}>{f.detail}</Text>
              {f.fix === 'answerWholesaler' && wsAsks[0] ? (
                <View style={s.wsRow}>
                  <Text style={s.itemText}>Were you at {wsAsks[0].name}?</Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Pressable style={s.fixBtn} onPress={() => answerWholesaler(wsAsks[0].id, true)} accessibilityRole="button" accessibilityLabel={`Yes, I was at ${wsAsks[0].name}`}>
                      <Text style={s.fixText}>Yes</Text>
                    </Pressable>
                    <Pressable style={s.fixBtn} onPress={() => answerWholesaler(wsAsks[0].id, false)} accessibilityRole="button" accessibilityLabel="No">
                      <Text style={s.fixText}>No</Text>
                    </Pressable>
                  </View>
                </View>
              ) : label(f) ? (
                <Pressable style={[s.fixBtn, { alignSelf: 'flex-start' }]} onPress={() => void fix(f)} accessibilityRole="button" accessibilityLabel={`${label(f)}: ${f.title}`}>
                  <Text style={s.fixText}>{label(f)}</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        ))
      )}
      {msg ? <Text style={s.itemText}>{msg}</Text> : null}
      <Text style={s.foot}>Checked on your phone with simple rules. Nothing is sent anywhere.</Text>
      <ProSheet visible={proOpen} onClose={() => setProOpen(false)} />
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 16, marginHorizontal: 16, marginBottom: 14 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  ok: { fontSize: 16, color: colors.sub },
  item: { flexDirection: 'row', gap: 12, paddingVertical: 12 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.silver },
  itemTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  itemText: { fontSize: 14, color: colors.sub, marginTop: 2, lineHeight: 19 },
  wsRow: { marginTop: 6, gap: 8 },
  fixBtn: { marginTop: 8, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.orangeSoft },
  fixText: { color: colors.orange, fontWeight: '700', fontSize: 15 },
  foot: { fontSize: 12, color: colors.sub, marginTop: 8 },
  compact: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginBottom: 14, padding: 14, borderRadius: radius, backgroundColor: colors.amberSoft },
  compactText: { flex: 1, color: colors.amber, fontWeight: '700', fontSize: 15 },
});
