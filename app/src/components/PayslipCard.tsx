import { Feather } from '@expo/vector-icons';
import { saved } from '../services/haptics';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { backPayMessage, checkPayslip, parseHours } from '../engine/payslip';
import { DayResult } from '../engine/types';
import { shareText } from '../services/share';
import { WeekSummary } from '../engine/week';
import { makeStore } from '../services/store';
import { useApp } from '../state/AppState';
import { colors, radius } from '../theme';
import { Sheet } from './Sheet';
import { Button } from './ui';

// "Check my payslip": type the hours on the payslip for this pay week, see if they match.

const h2 = (n: number) => n.toFixed(2);

export function PayslipCard({ w, days }: { w: WeekSummary; days: DayResult[] }) {
  const { settings, version } = useApp();
  const [hours, setHours] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [askMsg, setAskMsg] = useState('');

  useEffect(() => {
    let live = true;
    makeStore(settings.demo)
      .getPayslip(w.start)
      .then((h) => live && setHours(h));
    return () => {
      live = false;
    };
  }, [w.start, settings.demo, version]);

  const c = hours === null ? null : checkPayslip(w, hours);
  const tone = !c ? null : c.status === 'match' ? colors.orange : colors.amber;

  return (
    <>
      <Pressable style={({ pressed }) => [s.card, pressed && { opacity: 0.85 }]} onPress={() => setOpen(true)} accessibilityRole="button">
        <View style={s.head}>
          <Text style={s.label}>Payslip check</Text>
          <Feather name={c ? 'edit-2' : 'plus'} size={20} color={colors.orange} />
        </View>
        {!c ? (
          <Text style={s.empty}>Got your payslip? Type its hours to check you were paid for every hour.</Text>
        ) : (
          <>
            <View style={s.row}>
              <View style={{ flex: 1 }}>
                <Text style={s.num}>{h2(c.payslipHours)}</Text>
                <Text style={s.small}>Payslip hours</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.num}>{h2(c.smoroHours)}</Text>
                <Text style={s.small}>Smoro hours</Text>
              </View>
            </View>
            <View style={[s.result, { backgroundColor: c.status === 'match' ? colors.pill : colors.amberSoft }]}>
              <Feather name={c.status === 'match' ? 'check-circle' : 'alert-circle'} size={20} color={tone!} />
              <Text style={[s.resultText, { color: tone! }]}>
                {c.status === 'match'
                  ? 'Matches. Nice.'
                  : c.status === 'short'
                    ? `${h2(c.diffHours)} h short${c.money > 0 ? `, about $${c.money.toFixed(2)}` : ''}. Worth asking your boss.`
                    : `Payslip has ${h2(-c.diffHours)} h more than Smoro. Check the days marked "check".`}
              </Text>
            </View>
          </>
        )}
      </Pressable>
      {c && c.status === 'short' && (
        <Pressable
          style={({ pressed }) => [s.ask, pressed && { opacity: 0.8 }]}
          onPress={async () => {
            const r = await shareText(backPayMessage(days, w.start, c), 'Back pay request');
            setAskMsg(r === 'copied' ? 'Message copied. Paste it in a text or email to your boss.' : r === 'failed' ? "Couldn't share. Try again." : '');
          }}
          accessibilityRole="button"
        >
          <Feather name="send" size={18} color={colors.bg} />
          <Text style={s.askText}>Ask for back pay</Text>
        </Pressable>
      )}
      {askMsg ? <Text style={s.askNote}>{askMsg}</Text> : null}
      <PayslipSheet w={w} hours={hours} visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

function PayslipSheet({ w, hours, visible, onClose }: { w: WeekSummary; hours: number | null; visible: boolean; onClose: () => void }) {
  const { setPayslip } = useApp();
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    if (visible) {
      setText(hours === null ? '' : String(hours));
      setErr('');
    }
  }, [visible, hours]);

  const save = async () => {
    const h = parseHours(text);
    if (h === null) return setErr('Type the hours, like 38 or 37.5');
    await setPayslip(w.start, h);
    saved();
    onClose();
  };

  return (
    <Sheet visible={visible} title="Payslip check" onClose={onClose}>
      <Text style={s.help}>Find "hours" or "ordinary hours" on your payslip for this pay week. Add overtime hours too.</Text>
      <View style={s.inputBox}>
        <TextInput
          value={text}
          onChangeText={(v) => {
            setText(v);
            setErr('');
          }}
          placeholder="38.00"
          placeholderTextColor={colors.sub}
          keyboardType="decimal-pad"
          style={s.input}
          autoFocus
          onSubmitEditing={save}
        />
        <Text style={s.unit}>hours</Text>
      </View>
      {err ? <Text style={s.err}>{err}</Text> : null}
      <View style={s.buttons}>
        {hours !== null && (
          <Button
            title="Clear"
            kind="secondary"
            onPress={async () => {
              await setPayslip(w.start, null);
              onClose();
            }}
          />
        )}
        <Button title="Check" onPress={save} />
      </View>
      <Text style={s.help}>This is a guide only. Pay rules can be complex, so talk to your boss or Fair Work if it looks wrong.</Text>
    </Sheet>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 22, marginHorizontal: 16, marginBottom: 16, borderWidth: 1, borderColor: colors.line },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: 17, fontWeight: '600', color: colors.sub },
  empty: { fontSize: 16, color: colors.sub, marginTop: 8, lineHeight: 22 },
  row: { flexDirection: 'row', marginTop: 10 },
  num: { fontSize: 28, fontWeight: '900', color: colors.text },
  small: { fontSize: 14, color: colors.sub, marginTop: 2 },
  result: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, marginTop: 14 },
  resultText: { flex: 1, fontSize: 16, fontWeight: '700', lineHeight: 21 },
  ask: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: colors.amber, borderRadius: 18, height: 52, marginHorizontal: 16, marginTop: -6, marginBottom: 16 },
  askText: { color: colors.bg, fontSize: 17, fontWeight: '800' },
  askNote: { color: colors.sub, fontSize: 14, textAlign: 'center', marginTop: -8, marginBottom: 14 },
  help: { fontSize: 15, color: colors.sub, marginHorizontal: 20, marginBottom: 14, lineHeight: 21 },
  inputBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 12, marginHorizontal: 16, marginBottom: 14, borderWidth: 1, borderColor: colors.line },
  input: { flex: 1, minWidth: 0, fontSize: 32, fontWeight: '900', color: colors.text },
  unit: { fontSize: 18, color: colors.sub, fontWeight: '700' },
  err: { color: colors.amber, fontSize: 15, marginHorizontal: 20, marginBottom: 12, fontWeight: '600' },
  buttons: { flexDirection: 'row', gap: 10, marginHorizontal: 16, marginBottom: 14 },
});
