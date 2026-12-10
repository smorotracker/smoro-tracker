import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { at, fmtTime, MIN } from '../engine/time';
import { DayResult, Field, RouteRow } from '../engine/types';
import { useApp } from '../state/AppState';
import { clock, colors } from '../theme';
import { Sheet } from './Sheet';
import { Button, Card, Pill } from './ui';

// Fix times: the person's own edits are the only way to correct a day (rule 4).
// Every field keeps the auto value; "Back to auto" undoes an edit.

type Editing = { kind: 'start' | 'finish' } | { kind: 'lunchMins' } | { kind: 'job'; row: RouteRow } | null;

export function FixTimesSheet({ r, visible, onClose }: { r: DayResult; visible: boolean; onClose: () => void }) {
  const { setField, clearField, setJobLabel, clearJobLabel, now, today } = useApp();
  const [editing, setEditing] = useState<Editing>(null);
  const [draft, setDraft] = useState(0);
  const sh = r.shift;
  const jobs = r.rows.filter((x) => x.kind === 'job');

  // A sensible starting point when there is no time yet.
  const defaultTime = (key: 'start' | 'finish') => {
    const guess = at(r.day, key === 'start' ? 6 : 15);
    return r.day === today && key === 'finish' ? Math.round(now / (5 * MIN)) * 5 * MIN : guess;
  };

  const open = (e: NonNullable<Editing>, value: number) => {
    setEditing(e);
    setDraft(value);
  };

  const timeRow = (label: string, key: 'start' | 'finish', f: Field<number | null> | undefined) => {
    const value = f?.final ?? null;
    const isOpen = editing?.kind === key;
    return (
      <View key={key} style={s.block}>
        <Pressable
          style={s.row}
          onPress={() => open({ kind: key }, value ?? defaultTime(key))}
        >
          <Text style={s.label}>{label}</Text>
          <Text style={s.value}>{value === null ? '—' : clock(fmtTime(value))}</Text>
          <SourceTag f={f} />
        </Pressable>
        {isOpen && (
          <View style={s.editor}>
            <View style={s.steps}>
              {[-15, -5, 5, 15].map((d) => (
                <Pressable key={d} style={s.step} onPress={() => setDraft((v) => v + d * MIN)} accessibilityRole="button">
                  <Text style={s.stepText}>{d > 0 ? `+${d}` : d}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={s.draft}>{clock(fmtTime(draft))}</Text>
            <View style={s.actions}>
              <Button
                title="Save"
                onPress={async () => {
                  await setField(r.day, key, draft, f?.auto ?? null);
                  setEditing(null);
                }}
              />
              {f?.source === 'you' && (
                <>
                  <View style={{ width: 10 }} />
                  <Button
                    title="Back to auto"
                    kind="secondary"
                    onPress={async () => {
                      await clearField(r.day, key);
                      setEditing(null);
                    }}
                  />
                </>
              )}
            </View>
          </View>
        )}
      </View>
    );
  };

  return (
    <Sheet visible={visible} title="Fix times" onClose={onClose}>
      {!sh ? (
        <Card>
          <Text style={s.label}>No shift this day.</Text>
          <View style={[s.actions, { marginTop: 12 }]}>
            <Button title="Add a start time" onPress={() => open({ kind: 'start' }, defaultTime('start'))} />
          </View>
          {editing?.kind === 'start' && timeRow('Start', 'start', undefined)}
        </Card>
      ) : (
        <Card style={{ paddingVertical: 4 }}>
          {timeRow('Start', 'start', sh.start)}
          {timeRow('Finish', 'finish', sh.finish)}

          <View style={s.block}>
            <Pressable style={s.row} onPress={() => open({ kind: 'lunchMins' }, sh.lunchMins.final)} accessibilityRole="button">
              <Text style={s.label}>Lunch</Text>
              <Text style={s.value}>{sh.lunchMins.final}m</Text>
              <SourceTag f={sh.lunchMins} />
            </Pressable>
            {editing?.kind === 'lunchMins' && (
              <View style={s.editor}>
                <View style={s.steps}>
                  {[0, 15, 30, 45, 60].map((m) => (
                    <Pressable
                      key={m}
                      style={[s.step, sh.lunchMins.final === m && s.stepOn]}
                      onPress={async () => {
                        await setField(r.day, 'lunchMins', m, sh.lunchMins.auto);
                        setEditing(null);
                      }}
                    >
                      <Text style={[s.stepText, sh.lunchMins.final === m && { color: colors.bg }]}>{m}m</Text>
                    </Pressable>
                  ))}
                </View>
                {sh.lunchMins.source === 'you' && (
                  <View style={s.actions}>
                    <Button title="Back to auto" kind="secondary" onPress={() => clearField(r.day, 'lunchMins').then(() => setEditing(null))} />
                  </View>
                )}
              </View>
            )}
          </View>

          {jobs.map((row) => (
            <View key={row.id} style={s.block}>
              <Pressable style={s.row} onPress={() => open({ kind: 'job', row }, row.jobNumber ?? 1)} accessibilityRole="button">
                <Text style={s.label}>{row.arrive !== undefined ? clock(fmtTime(row.arrive)) : ''}</Text>
                <Text style={s.value}>{row.label}</Text>
                <Pill text={row.labelEdited ? 'edited' : 'auto'} tone={row.labelEdited ? 'orange' : 'grey'} />
              </Pressable>
              {editing?.kind === 'job' && editing.row.id === row.id && (
                <View style={s.editor}>
                  <View style={s.steps}>
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <Pressable
                        key={n}
                        style={[s.step, row.jobNumber === n && s.stepOn]}
                        onPress={async () => {
                          await setJobLabel(r.day, row.id, n, row.jobNumber ?? n);
                          setEditing(null);
                        }}
                      >
                        <Text style={[s.stepText, row.jobNumber === n && { color: colors.bg }]}>{n}</Text>
                      </Pressable>
                    ))}
                  </View>
                  {row.labelEdited && (
                    <View style={s.actions}>
                      <Button title="Back to auto" kind="secondary" onPress={() => clearJobLabel(r.day, row.id).then(() => setEditing(null))} />
                    </View>
                  )}
                </View>
              )}
            </View>
          ))}
        </Card>
      )}
      <Text style={s.hint}>Tap a time to change it.{'\n'}Your change always wins.</Text>
    </Sheet>
  );
}

function SourceTag({ f }: { f?: Field<number | null> | Field<number> }) {
  if (f?.source === 'you') return <Pill text="edited" tone="orange" />;
  return <Pill text="auto" tone="grey" />;
}

const s = StyleSheet.create({
  block: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.silver },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 10 },
  label: { flex: 1, fontSize: 17, fontWeight: '700', color: colors.text },
  value: { fontSize: 17, fontWeight: '700', color: colors.orange },
  editor: { paddingBottom: 14, gap: 12 },
  steps: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  step: {
    minWidth: 52,
    height: 44,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
  },
  stepOn: { backgroundColor: colors.orange, borderColor: colors.orange },
  stepText: { fontSize: 16, fontWeight: '700', color: colors.text },
  draft: { fontSize: 32, fontWeight: '800', color: colors.text, textAlign: 'center' },
  actions: { flexDirection: 'row' },
  hint: { fontSize: 15, color: colors.sub, textAlign: 'center', marginTop: 12, lineHeight: 22 },
});
