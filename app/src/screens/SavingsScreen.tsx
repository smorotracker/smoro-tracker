import { Feather } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Sheet } from '../components/Sheet';
import { TAB_BAR_SPACE } from '../components/TabBar';
import { Button } from '../components/ui';
import { RULES } from '../engine/rules';
import { bestPlan, Goal, goalInsights, hoursOfWork, Income, Plan, plans, simpleWeekly, taxTime, WeekNow, weeklyTakeHome } from '../engine/savings';
import { summariseWeek } from '../engine/week';
import { ProSheet, ProTeaser } from '../components/ProSheet';
import { useWeek } from '../state/useWeek';
import { addDays, fmtDayShort, payWeekStart } from '../engine/time';
import { saved as savedTap } from '../services/haptics';
import { makeStore } from '../services/store';
import { shareTaxPack } from '../services/taxPack';
import { useApp } from '../state/AppState';
import { useTotals } from '../state/useTotals';
import { colors, radius } from '../theme';

// Savings: what you want to save for, and a plan built from your real hours and pay.

const money = (n: number) => `$${Math.round(n).toLocaleString('en-AU')}`;
const dateText = (day: string) => `${fmtDayShort(day)} ${day.slice(0, 4)}`;

function exampleGoal(today: string): Goal {
  return { id: 'example', name: 'Ute deposit', target: 5000, saved: 1200, by: addDays(today, 7 * 30), made: today };
}

export function SavingsScreen() {
  const { settings, today } = useApp();
  const t = useTotals();
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [editing, setEditing] = useState<Goal | 'new' | null>(null);
  const [adding, setAdding] = useState<Goal | null>(null);
  const [proOpen, setProOpen] = useState(false);
  const [packing, setPacking] = useState(false);
  const store = makeStore(settings.demo);

  useEffect(() => {
    let live = true;
    store.getGoals().then((g) => live && setGoals(g ?? (settings.demo ? [exampleGoal(today)] : [])));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.demo]);

  const save = async (list: Goal[]) => {
    setGoals(list);
    await store.saveGoals(list);
  };
  const put = (g: Goal) => save(goals!.some((x) => x.id === g.id) ? goals!.map((x) => (x.id === g.id ? g : x)) : [...goals!, g]);

  const pro = settings.pro;
  const tracked: Income | null = t && t.weeksTracked >= 1 ? { grossWeekly: t.weeklyAvgPay, overtimeWeekly: t.weeklyAvgOvertimePay, weeksTracked: t.weeksTracked } : null;
  const inc = pro ? tracked : null; // pay-based plans are Pro
  const days = useWeek(payWeekStart(today));
  const w = days ? summariseWeek(days, today) : null;
  const weekNow: WeekNow | null = w
    ? { paidMins: w.paidMins, overtimeMins: w.overtimeMins, overtimePay: (w.overtimeMins / 60) * RULES.overtimeRate, daysWorked: w.daysWorked }
    : null;
  const tax = pro && t ? taxTime(t.year.pay, t.weeksTracked) : null;

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE }}>
      <View style={s.header}>
        <Text style={s.h1}>Savings</Text>
      </View>

      {!t || !goals ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.orange} />
      ) : (
        <>
          {!pro ? (
            <ProTeaser title="Plans from your real pay" onOpen={() => setProOpen(true)} />
          ) : (
          <View style={s.card}>
            <View style={s.goalHead}>
              <Text style={s.label}>Your pay, after tax</Text>
              <Pressable onPress={() => setProOpen(true)} hitSlop={8}>
                <Text style={s.proTag}>PRO</Text>
              </Pressable>
            </View>
            {inc ? (
              <>
                <View style={s.payRow}>
                  <Text style={s.big}>{money(weeklyTakeHome(inc.grossWeekly))}</Text>
                  <Text style={s.per}>a week</Text>
                </View>
                <Text style={s.sub}>
                  Average of {Math.round(inc.weeksTracked)} weeks · {money(inc.grossWeekly)} before tax · {Math.round(t.weeklyAvgMins / 60)} h a week
                </Text>
              </>
            ) : (
              <Text style={s.sub}>Smoro needs about a week of tracking to work out your pay.</Text>
            )}
          </View>
          )}

          {goals.map((g) => (
            <GoalCard
              key={g.id}
              g={g}
              inc={inc}
              weeklyMins={t.weeklyAvgMins}
              week={weekNow}
              today={today}
              onPick={(p) => put({ ...g, plan: p.kind })}
              onEdit={() => setEditing(g)}
              onAdd={() => setAdding(g)}
            />
          ))}

          <Pressable style={({ pressed }) => [s.addGoal, pressed && { opacity: 0.8 }]} onPress={() => setEditing('new')} accessibilityRole="button">
            <Feather name="plus" size={22} color={colors.bg} />
            <Text style={s.addGoalText}>{goals.length ? 'Add another goal' : 'What are you saving for?'}</Text>
          </Pressable>
          {tax && (
            <View style={s.card}>
              <Text style={s.label}>Tax time estimate</Text>
              <View style={s.payRow}>
                <Text style={s.big}>{money(tax.tax)}</Text>
                <Text style={s.per}>tax this year</Text>
              </View>
              <Text style={s.sub}>
                On about {money(tax.fullYear)} pay for the year (1 July to 30 June). Your boss should hold this back from each pay, so check your payslips add up.
              </Text>
              <View style={{ flexDirection: 'row', marginTop: 14 }}>
                <Button
                  title={packing ? 'Making it…' : 'Get tax time pack (PDF)'}
                  kind="secondary"
                  onPress={async () => {
                    setPacking(true);
                    await shareTaxPack(settings, today);
                    setPacking(false);
                  }}
                />
              </View>
            </View>
          )}
          <Text style={s.foot}>
            {pro ? 'Tax is a rough guess for an Australian resident. Pay is from your tracked hours.' : 'Free: set goals and log what you save. Pro uses your tracked pay and hours.'}
          </Text>
        </>
      )}

      <GoalSheet
        goal={editing === 'new' ? null : editing}
        visible={!!editing}
        today={today}
        onClose={() => setEditing(null)}
        onSave={async (g) => {
          await put(g);
          setEditing(null);
        }}
        onDelete={async (id) => {
          await save(goals!.filter((x) => x.id !== id));
          setEditing(null);
        }}
      />
      <ProSheet visible={proOpen} onClose={() => setProOpen(false)} />
      <DepositSheet
        goal={adding}
        suggest={adding && inc ? pickPlan(adding, inc, today).weekly : null}
        onClose={() => setAdding(null)}
        onSave={async (amount) => {
          if (!adding) return;
          await put({ ...adding, saved: Math.max(0, adding.saved + amount) });
          savedTap();
          setAdding(null);
        }}
      />
    </ScrollView>
  );
}

function pickPlan(g: Goal, inc: Income, today: string): Plan {
  const list = plans(g, inc, today);
  return list.find((p) => p.kind === g.plan) ?? bestPlan(list);
}

function GoalCard({
  g,
  inc,
  weeklyMins,
  week,
  today,
  onPick,
  onEdit,
  onAdd,
}: {
  g: Goal;
  inc: Income | null;
  weeklyMins: number;
  week: WeekNow | null;
  today: string;
  onPick: (p: Plan) => void;
  onEdit: () => void;
  onAdd: () => void;
}) {
  const left = Math.max(0, g.target - g.saved);
  const pct = g.target > 0 ? Math.min(1, g.saved / g.target) : 0;
  const list = inc ? plans(g, inc, today) : [];
  const best = list.length ? bestPlan(list) : null;
  const chosen = list.find((p) => p.kind === g.plan) ?? best;
  const hours = inc ? hoursOfWork(left, inc, weeklyMins) : 0;
  const simple = !inc && left > 0 ? simpleWeekly(g, today) : null;
  const tips = inc && week ? goalInsights(g, chosen, inc, week, weeklyMins, today) : [];

  return (
    <View style={s.card}>
      <View style={s.goalHead}>
        <Text style={s.goalName} numberOfLines={1}>
          {g.name}
        </Text>
        <Pressable onPress={onEdit} hitSlop={10} accessibilityLabel={`Edit ${g.name}`}>
          <Feather name="edit-2" size={20} color={colors.orange} />
        </Pressable>
      </View>
      <View style={s.payRow}>
        <Text style={s.big}>{money(g.saved)}</Text>
        <Text style={s.per}>of {money(g.target)}</Text>
      </View>
      <View style={s.progress}>
        <View style={[s.progressFill, { width: `${pct * 100}%` }]} />
      </View>
      <Text style={s.sub}>
        {left === 0 ? 'Done. Nice work.' : `${money(left)} to go${hours ? ` · about ${Math.round(hours)} hours of work` : ''}`}
        {g.by ? ` · by ${dateText(g.by)}` : ''}
      </Text>

      {simple !== null && <Text style={s.simple}>Save {money(simple)} a week to get there in time.</Text>}

      {tips.length > 0 && (
        <View style={{ marginTop: 14, gap: 8 }}>
          {tips.map((i) => (
            <View key={i.id} style={[s.tip, i.tone === 'warn' && { backgroundColor: colors.amberSoft }]}>
              <Feather name={i.tone === 'warn' ? 'alert-circle' : 'zap'} size={18} color={i.tone === 'warn' ? colors.amber : colors.orange} style={{ marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <Text style={[s.tipTitle, i.tone === 'warn' && { color: colors.amber }]}>{i.title}</Text>
                <Text style={s.tipBody}>{i.body}</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {left > 0 && list.length > 0 && (
        <>
          <Text style={[s.label, { marginTop: 18, marginBottom: 6 }]}>Pick a plan</Text>
          {list.map((p) => {
            const on = chosen?.kind === p.kind;
            const late = p.meetsDate === false;
            return (
              <Pressable key={p.kind} style={[s.plan, on && s.planOn]} onPress={() => onPick(p)} accessibilityRole="radio" accessibilityState={{ checked: on }}>
                <View style={{ flex: 1 }}>
                  <View style={s.planHead}>
                    <Text style={[s.planTitle, on && { color: colors.bg }]}>{p.title}</Text>
                    {p === best && <Text style={[s.best, on && { color: colors.bg, borderColor: colors.bg }]}>Best</Text>}
                  </View>
                  <Text style={[s.planSub, on && { color: colors.bg }]}>
                    {p.weekly > 0 ? `${money(p.weekly)} a week · ${Math.round(p.share * 100)}% of pay` : 'No overtime yet'}
                  </Text>
                  <Text style={[s.planSub, on && { color: colors.bg }, late && !on && { color: colors.amber }]}>
                    {!p.doneBy || p.weeks > 260 ? 'Takes over 5 years' : `Done by ${dateText(p.doneBy)}${late ? ' · too late' : ''}`}
                  </Text>
                </View>
                <Feather name={on ? 'check-circle' : 'circle'} size={22} color={on ? colors.bg : colors.sub} />
              </Pressable>
            );
          })}
          {chosen && chosen.share > 0.5 && <Text style={s.warn}>That's over half your pay. Think about a later date.</Text>}
        </>
      )}

      {left > 0 && (
        <View style={{ marginTop: 14, flexDirection: 'row' }}>
          <Button title="+ Add savings" onPress={onAdd} />
        </View>
      )}
    </View>
  );
}

const WHEN: { label: string; weeks: number | null }[] = [
  { label: '3 months', weeks: 13 },
  { label: '6 months', weeks: 26 },
  { label: '1 year', weeks: 52 },
  { label: 'No date', weeks: null },
];

function GoalSheet({
  goal,
  visible,
  today,
  onClose,
  onSave,
  onDelete,
}: {
  goal: Goal | null;
  visible: boolean;
  today: string;
  onClose: () => void;
  onSave: (g: Goal) => void;
  onDelete: (id: string) => void;
}) {
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [saved, setSaved] = useState('');
  const [by, setBy] = useState<string | undefined>();
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!visible) return;
    setName(goal?.name ?? '');
    setTarget(goal ? String(goal.target) : '');
    setSaved(goal ? String(goal.saved) : '');
    setBy(goal ? goal.by : addDays(today, 26 * 7));
    setErr('');
  }, [visible, goal, today]);

  const num = (v: string) => Number(v.replace(/[$,\s]/g, ''));

  const submit = () => {
    const t = num(target);
    const sv = saved.trim() ? num(saved) : 0;
    if (!name.trim()) return setErr('Give it a name, like "Car"');
    if (!isFinite(t) || t <= 0) return setErr('How much do you need? Like 5000');
    if (!isFinite(sv) || sv < 0) return setErr('Saved so far should be a number');
    onSave({ id: goal?.id ?? `g${Date.now()}`, name: name.trim(), target: t, saved: sv, by, plan: goal?.plan, made: goal?.made ?? today });
  };

  return (
    <Sheet visible={visible} title={goal ? 'Edit goal' : 'New goal'} onClose={onClose}>
      <Field label="What for?">
        <TextInput value={name} onChangeText={setName} placeholder="e.g. Car, holiday, tools" placeholderTextColor={colors.sub} style={s.input} autoCapitalize="sentences" />
      </Field>
      <Field label="How much?">
        <TextInput value={target} onChangeText={setTarget} placeholder="5000" placeholderTextColor={colors.sub} keyboardType="decimal-pad" style={s.input} />
      </Field>
      <Field label="Saved so far">
        <TextInput value={saved} onChangeText={setSaved} placeholder="0" placeholderTextColor={colors.sub} keyboardType="decimal-pad" style={s.input} />
      </Field>
      <Text style={s.fieldLabel}>By when?</Text>
      <View style={s.chips}>
        {WHEN.map((w) => {
          const d = w.weeks === null ? undefined : addDays(today, w.weeks * 7);
          const on = w.weeks === null ? !by : !!by && by === d;
          return (
            <Pressable key={w.label} style={[s.chip, on && s.chipOn]} onPress={() => setBy(d)}>
              <Text style={[s.chipText, on && { color: colors.bg }]}>{w.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {by && !WHEN.some((w) => w.weeks !== null && addDays(today, w.weeks * 7) === by) ? <Text style={s.help}>By {dateText(by)}</Text> : null}
      {err ? <Text style={s.err}>{err}</Text> : null}
      <View style={s.buttons}>
        {goal && <Button title="Delete" kind="secondary" onPress={() => onDelete(goal.id)} />}
        <Button title="Save" onPress={submit} />
      </View>
    </Sheet>
  );
}

function DepositSheet({ goal, suggest, onClose, onSave }: { goal: Goal | null; suggest: number | null; onClose: () => void; onSave: (amount: number) => void }) {
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    if (goal) {
      setText(suggest ? String(Math.round(suggest)) : '');
      setErr('');
    }
  }, [goal, suggest]);

  const submit = () => {
    const n = Number(text.replace(/[$,\s]/g, ''));
    if (!isFinite(n) || n === 0) return setErr('Type an amount, like 100');
    onSave(n);
  };

  return (
    <Sheet visible={!!goal} title={goal ? `Add to ${goal.name}` : ''} onClose={onClose}>
      <Text style={s.help}>How much did you put away? Use a minus to take some out.</Text>
      <Field label="Amount">
        <TextInput value={text} onChangeText={setText} placeholder="100" placeholderTextColor={colors.sub} keyboardType="numbers-and-punctuation" style={s.input} autoFocus onSubmitEditing={submit} />
      </Field>
      {err ? <Text style={s.err}>{err}</Text> : null}
      <View style={s.buttons}>
        <Button title="Save" onPress={submit} />
      </View>
    </Sheet>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <Text style={s.fieldLabel}>{label}</Text>
      <View style={s.inputBox}>{children}</View>
    </>
  );
}

const s = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 14 },
  h1: { fontSize: 34, fontWeight: '800', color: colors.text },
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 22, marginHorizontal: 16, marginBottom: 16, borderWidth: 1, borderColor: colors.line },
  label: { fontSize: 17, fontWeight: '600', color: colors.sub },
  payRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 4 },
  big: { fontSize: 40, fontWeight: '900', color: colors.text, letterSpacing: -0.5 },
  per: { fontSize: 19, fontWeight: '700', color: colors.sub },
  sub: { fontSize: 16, color: colors.sub, marginTop: 8, lineHeight: 22 },
  goalHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  goalName: { flex: 1, fontSize: 24, fontWeight: '900', color: colors.text },
  progress: { height: 10, borderRadius: 5, backgroundColor: colors.pill, marginTop: 12, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 5, backgroundColor: colors.orange },
  plan: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.pill, borderRadius: 18, padding: 14, marginTop: 8 },
  planOn: { backgroundColor: colors.orange },
  planHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  planTitle: { flexShrink: 1, fontSize: 17, fontWeight: '800', color: colors.text },
  best: { flexShrink: 0, fontSize: 12, fontWeight: '800', color: colors.orange, borderWidth: 1, borderColor: colors.orange, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1, overflow: 'hidden' },
  planSub: { fontSize: 15, color: colors.sub, marginTop: 3 },
  proTag: { color: colors.bg, backgroundColor: colors.orange, fontWeight: '900', fontSize: 12, borderRadius: 7, paddingHorizontal: 7, paddingVertical: 2, overflow: 'hidden' },
  simple: { fontSize: 17, fontWeight: '700', color: colors.text, marginTop: 12 },
  tip: { flexDirection: 'row', gap: 10, backgroundColor: colors.pill, borderRadius: 14, padding: 12 },
  tipTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  tipBody: { fontSize: 15, color: colors.sub, marginTop: 2, lineHeight: 20 },
  warn: { color: colors.amber, fontSize: 15, fontWeight: '600', marginTop: 10 },
  addGoal: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: colors.orange, borderRadius: 18, height: 56, marginHorizontal: 16, marginBottom: 14 },
  addGoalText: { color: colors.bg, fontSize: 18, fontWeight: '800' },
  foot: { fontSize: 13, color: colors.sub, textAlign: 'center', marginHorizontal: 32, marginTop: 4, lineHeight: 18 },
  fieldLabel: { fontSize: 15, fontWeight: '700', color: colors.sub, marginHorizontal: 20, marginBottom: 6 },
  inputBox: { backgroundColor: colors.card, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 12, marginHorizontal: 16, marginBottom: 14, borderWidth: 1, borderColor: colors.line },
  input: { fontSize: 20, fontWeight: '700', color: colors.text, minWidth: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginHorizontal: 16, marginBottom: 14 },
  chip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.line },
  chipOn: { backgroundColor: colors.orange, borderColor: colors.orange },
  chipText: { fontSize: 16, fontWeight: '700', color: colors.text },
  help: { fontSize: 15, color: colors.sub, marginHorizontal: 20, marginBottom: 12, lineHeight: 21 },
  err: { color: colors.amber, fontSize: 15, marginHorizontal: 20, marginBottom: 12, fontWeight: '600' },
  buttons: { flexDirection: 'row', gap: 10, marginHorizontal: 16, marginBottom: 14 },
});
