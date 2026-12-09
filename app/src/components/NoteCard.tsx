import { Feather } from '@expo/vector-icons';
import { saved } from '../services/haptics';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { DayResult } from '../engine/types';
import { useApp } from '../state/AppState';
import { colors, radius } from '../theme';
import { Sheet } from './Sheet';
import { Button } from './ui';

// A few words about the day: what you worked on. Handy for the apprentice logbook and shows on the timesheet.

const IDEAS = ['Ran cable', 'Fit-off', 'Switchboard', 'Testing', 'Rough-in', 'Service call'];
export const NOTE_MAX = 280;

export function NoteCard({ r }: { r: DayResult }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable style={({ pressed }) => [s.card, pressed && { opacity: 0.85 }]} onPress={() => setOpen(true)} accessibilityRole="button">
        <View style={s.head}>
          <Text style={s.label}>Notes</Text>
          <Feather name={r.note ? 'edit-2' : 'plus'} size={20} color={colors.orange} />
        </View>
        {r.note ? <Text style={s.note}>{r.note}</Text> : <Text style={s.empty}>What did you work on? Add a note for your logbook.</Text>}
      </Pressable>
      <NoteSheet r={r} visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function NoteSheet({ r, visible, onClose }: { r: DayResult; visible: boolean; onClose: () => void }) {
  const { setNote } = useApp();
  const [text, setText] = useState(r.note ?? '');
  useEffect(() => {
    if (visible) setText(r.note ?? '');
  }, [visible, r.note]);

  // Done and Save both keep what was typed.
  const save = async () => {
    if (text.trim() !== (r.note ?? '')) {
      await setNote(r.day, text);
      saved();
    }
    onClose();
  };

  const add = (idea: string) => setText((t) => (t.trim() ? `${t.trim().replace(/[.,]$/, '')}, ${idea.toLowerCase()}` : idea).slice(0, NOTE_MAX));

  return (
    <Sheet visible={visible} title="Day notes" onClose={save}>
      <View style={s.chips}>
        {IDEAS.map((i) => (
          <Pressable key={i} style={s.chip} onPress={() => add(i)} accessibilityRole="button">
            <Text style={s.chipText}>+ {i}</Text>
          </Pressable>
        ))}
      </View>
      <View style={s.inputBox}>
        <TextInput
          value={text}
          onChangeText={(v) => setText(v.slice(0, NOTE_MAX))}
          placeholder="e.g. Rough-in at the Smith St job"
          placeholderTextColor={colors.sub}
          style={s.input}
          multiline
          autoFocus
        />
        <Text style={s.count}>
          {text.length}/{NOTE_MAX}
        </Text>
      </View>
      <View style={s.buttons}>
        {r.note ? (
          <Button
            title="Clear"
            kind="secondary"
            onPress={async () => {
              await setNote(r.day, '');
              onClose();
            }}
          />
        ) : null}
        <Button title="Save" onPress={save} />
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 22, marginHorizontal: 16, marginBottom: 16, borderWidth: 1, borderColor: colors.line },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: 17, fontWeight: '600', color: colors.sub },
  note: { fontSize: 18, color: colors.text, marginTop: 8, lineHeight: 25 },
  empty: { fontSize: 16, color: colors.sub, marginTop: 8, lineHeight: 22 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginHorizontal: 16, marginBottom: 14 },
  chip: { backgroundColor: colors.pill, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  chipText: { color: colors.orange, fontSize: 15, fontWeight: '700' },
  inputBox: { backgroundColor: colors.card, borderRadius: 20, padding: 16, marginHorizontal: 16, marginBottom: 14, borderWidth: 1, borderColor: colors.line },
  input: { fontSize: 18, color: colors.text, minHeight: 110, textAlignVertical: 'top' },
  count: { fontSize: 13, color: colors.sub, alignSelf: 'flex-end', marginTop: 6 },
  buttons: { flexDirection: 'row', gap: 10, marginHorizontal: 16, marginBottom: 14 },
});
