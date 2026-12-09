import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { CheckIcon, PlusIcon, TrashIcon } from '../components/icons';
import { Sheet } from '../components/Sheet';
import { TAB_BAR_SPACE } from '../components/TabBar';
import { Button, Card, CardLabel, Pill, SectionTitle } from '../components/ui';
import { addDays, daysBetween, fmtDayShort } from '../engine/time';
import { Bill, getBills, getSavings, saveBills, saveSavings, Savings } from '../services/store';
import { useApp } from '../state/AppState';
import { colors } from '../theme';

// Savings tab (from the Muse tracker): the Bali trip goal, and bills to tick off.
// Kept on the phone only. Nothing here changes hours or pay.

/** "$1,500" */
export const money0 = (n: number) => `$${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;

/** Typed dollars -> number, or null if it isn't one. */
const dollars = (s: string) => {
  const n = Number(s.replace(/[$,\s]/g, ''));
  return s.trim() !== '' && Number.isFinite(n) && n >= 0 ? n : null;
};

export function SavingsScreen() {
  const { today } = useApp();
  const [sv, setSv] = useState<Savings | null>(null);
  const [bills, setBills] = useState<Bill[]>([]);
  const [editing, setEditing] = useState(false);
  const [input, setInput] = useState('');
  const [err, setErr] = useState('');
  const [addOpen, setAddOpen] = useState(false);

  useEffect(() => {
    getSavings().then(setSv);
    getBills().then(setBills);
  }, []);

  const updateBills = (next: Bill[]) => {
    setBills(next);
    void saveBills(next);
  };

  if (!sv) return null;
  const left = Math.max(0, sv.target - sv.saved);
  const pct = sv.target > 0 ? Math.min(100, (sv.saved / sv.target) * 100) : 0;
  const daysTo = Math.max(0, daysBetween(today, sv.from));
  const stillToPay = bills.filter((b) => !b.paid).reduce((n, b) => n + b.amount, 0);

  const saveBalance = () => {
    const n = dollars(input);
    if (n === null) return setErr('Type an amount');
    const next = { ...sv, saved: n };
    setSv(next);
    void saveSavings(next);
    setErr('');
    setEditing(false);
  };

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE }} keyboardShouldPersistTaps="handled">
      <View style={s.header}>
        <Text style={s.h1}>Savings</Text>
      </View>

      <Card>
        <View style={s.headRow}>
          <CardLabel style={{ flex: 1, marginBottom: 0 }}>
            {sv.trip} · {fmtDayShort(sv.from)} – {fmtDayShort(sv.to)}
          </CardLabel>
          <Pill text={`${daysTo} days`} small />
        </View>
        <Text style={s.big} accessibilityLabel={`${money0(sv.saved)} saved`}>
          {money0(sv.saved)}
        </Text>
        <Text style={s.sub}>saved of {money0(sv.target)}</Text>
        <View style={s.track} accessibilityLabel={`${Math.round(pct)} percent saved`}>
          <View style={[s.fill, { width: `${pct}%` }]} />
        </View>
        <Text style={s.toGo}>
          {money0(left)} <Text style={s.sub}>to go</Text>
        </Text>

        {editing ? (
          <View style={{ marginTop: 14 }}>
            <Text style={s.inputLabel}>Saved so far ($)</Text>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder={String(Math.round(sv.saved))}
              placeholderTextColor={colors.sub}
              keyboardType="decimal-pad"
              style={s.input}
              autoFocus
            />
            <View style={s.btnRow}>
              <Button title="Save" small onPress={saveBalance} />
              <Button
                title="Cancel"
                kind="secondary"
                small
                onPress={() => {
                  setEditing(false);
                  setErr('');
                }}
              />
            </View>
            {err ? <Text style={s.err}>{err}</Text> : null}
          </View>
        ) : (
          <View style={{ flexDirection: 'row', marginTop: 16 }}>
            <Button
              title="Update balance"
              kind="secondary"
              onPress={() => {
                setInput('');
                setEditing(true);
              }}
            />
          </View>
        )}
      </Card>

      <Card>
        <View style={s.headRow}>
          <CardLabel style={{ flex: 1, marginBottom: 0 }}>Bills</CardLabel>
          <Pressable onPress={() => setAddOpen(true)} hitSlop={10} style={s.iconBtn} accessibilityLabel="Add a bill">
            <PlusIcon color={colors.text} />
          </Pressable>
        </View>
        {bills.length === 0 && <Text style={[s.sub, { marginTop: 10 }]}>No bills.</Text>}
        {bills.map((b, i) => (
          <View key={b.id} style={[s.billRow, i < bills.length - 1 && s.divider]}>
            <Pressable
              onPress={() => updateBills(bills.map((x) => (x.id === b.id ? { ...x, paid: !x.paid } : x)))}
              style={[s.box, b.paid && s.boxOn]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: b.paid }}
              accessibilityLabel={`${b.label}, ${money0(b.amount)}, due ${fmtDayShort(b.date)}`}
              hitSlop={8}
            >
              {b.paid && <CheckIcon color={colors.accentInk} />}
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={[s.billName, b.paid && s.paid]} numberOfLines={1}>
                {b.label}
              </Text>
              <Text style={s.billDate}>{fmtDayShort(b.date)}</Text>
            </View>
            <Text style={[s.billAmt, b.paid && s.paid]}>{money0(b.amount)}</Text>
            <Pressable
              onPress={() => updateBills(bills.filter((x) => x.id !== b.id))}
              hitSlop={10}
              style={s.iconBtn}
              accessibilityLabel={`Delete bill ${b.label}`}
            >
              <TrashIcon color={colors.sub} />
            </Pressable>
          </View>
        ))}
        <Text style={[s.toGo, { marginTop: 14 }]}>
          {money0(stillToPay)} <Text style={s.sub}>still to pay</Text>
        </Text>
      </Card>

      <AddBillSheet
        visible={addOpen}
        today={today}
        onClose={() => setAddOpen(false)}
        onAdd={(b) => updateBills([...bills, b].sort((x, y) => x.date.localeCompare(y.date)))}
      />
    </ScrollView>
  );
}

function AddBillSheet({ visible, today, onClose, onAdd }: { visible: boolean; today: string; onClose: () => void; onAdd: (b: Bill) => void }) {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [err, setErr] = useState('');

  const add = () => {
    const n = dollars(amount);
    if (!name.trim()) return setErr('Type a name');
    if (n === null) return setErr('Type an amount');
    onAdd({ id: `b${Date.now()}`, label: name.trim(), amount: Math.round(n), date, paid: false });
    setName('');
    setAmount('');
    setDate(today);
    setErr('');
    onClose();
  };

  return (
    <Sheet visible={visible} title="Add a bill" onClose={onClose}>
      <SectionTitle>Name</SectionTitle>
      <Card>
        <TextInput value={name} onChangeText={setName} placeholder="e.g. Phone" placeholderTextColor={colors.sub} style={s.inputBare} autoCapitalize="words" />
      </Card>
      <SectionTitle>Amount ($)</SectionTitle>
      <Card>
        <TextInput value={amount} onChangeText={setAmount} placeholder="0" placeholderTextColor={colors.sub} style={s.inputBare} keyboardType="decimal-pad" />
      </Card>
      <SectionTitle>Due</SectionTitle>
      <Card style={s.dateRow}>
        <Pressable onPress={() => setDate(addDays(date, -1))} style={s.step} accessibilityLabel="Day before">
          <Text style={s.stepText}>‹</Text>
        </Pressable>
        <Text style={s.dateText}>{fmtDayShort(date)}</Text>
        <Pressable onPress={() => setDate(addDays(date, 1))} style={s.step} accessibilityLabel="Day after">
          <Text style={s.stepText}>›</Text>
        </Pressable>
      </Card>
      <View style={[s.btnRow, { marginHorizontal: 16 }]}>
        <Button title="Add bill" onPress={add} />
      </View>
      {err ? <Text style={[s.err, { marginHorizontal: 32 }]}>{err}</Text> : null}
    </Sheet>
  );
}

const s = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 14 },
  h1: { fontSize: 34, fontWeight: '800', color: colors.text },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  big: { fontSize: 64, fontWeight: '900', color: colors.accent, marginTop: 10, letterSpacing: -1 },
  sub: { fontSize: 17, color: colors.sub, fontWeight: '500' },
  track: { height: 14, borderRadius: 7, backgroundColor: colors.raised, overflow: 'hidden', marginTop: 14 },
  fill: { height: '100%', borderRadius: 7, backgroundColor: colors.accent },
  toGo: { fontSize: 26, fontWeight: '800', color: colors.text, marginTop: 12 },
  inputLabel: { fontSize: 15, fontWeight: '600', color: colors.text, marginBottom: 6 },
  input: {
    fontSize: 20,
    color: colors.text,
    backgroundColor: colors.raised,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  inputBare: { fontSize: 17, color: colors.text, paddingVertical: 4 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  err: { fontSize: 15, color: colors.amber, fontWeight: '600', marginTop: 10 },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  billRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  box: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: colors.sub,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  billName: { fontSize: 18, fontWeight: '700', color: colors.text },
  billDate: { fontSize: 15, color: colors.sub, marginTop: 1 },
  billAmt: { fontSize: 19, fontWeight: '800', color: colors.text },
  paid: { color: colors.sub, textDecorationLine: 'line-through' },
  dateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 },
  step: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 28, color: colors.text, fontWeight: '700', marginTop: -3 },
  dateText: { fontSize: 22, fontWeight: '800', color: colors.text },
});
