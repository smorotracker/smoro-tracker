import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DayOffNote, DayResult } from '../engine/types';
import { useApp } from '../state/AppState';
import { colors } from '../theme';
import { Sheet } from './Sheet';
import { Button, Card, SectionTitle } from './ui';

// Rule 9: day off turns tracking off for that day only.
// With a shift already going it can be a half day (morning kept).

const NOTES: DayOffNote[] = ['Sick', 'RDO', 'Holiday', 'Other'];

export function DayOffSheet({ r, visible, onClose }: { r: DayResult; visible: boolean; onClose: () => void }) {
  const { setDayOff, clearDayOff, today } = useApp();
  const [note, setNote] = useState<DayOffNote>(r.dayOff?.note ?? 'Sick');
  const canHalf = r.day === today && r.status === 'open';
  const [half, setHalf] = useState(canHalf);

  if (r.dayOff) {
    return (
      <Sheet visible={visible} title="Day off" onClose={onClose}>
        <Card>
          <Text style={s.title}>{r.dayOff.note}</Text>
          <Text style={s.small}>{r.dayOff.half ? 'Half day: morning kept' : 'Tracking is off this day'}</Text>
        </Card>
        <View style={s.buttons}>
          <Button
            title="Undo day off"
            kind="secondary"
            onPress={async () => {
              await clearDayOff(r.day);
              onClose();
            }}
          />
        </View>
      </Sheet>
    );
  }

  return (
    <Sheet visible={visible} title="Day off" onClose={onClose}>
      <SectionTitle>Reason</SectionTitle>
      <View style={s.chips}>
        {NOTES.map((n) => (
          <Pressable key={n} onPress={() => setNote(n)} style={[s.chip, note === n && s.chipOn]} accessibilityRole="button">
            <Text style={[s.chipText, note === n && { color: colors.bg }]}>{n}</Text>
          </Pressable>
        ))}
      </View>

      {canHalf && (
        <Card>
          <Pressable style={s.rowBetween} onPress={() => setHalf(!half)} accessibilityRole="button">
            <View>
              <Text style={s.title}>Half day</Text>
              <Text style={s.small}>Keep this morning</Text>
            </View>
            <View style={[s.check, half && s.checkOn]}>{half && <Text style={{ color: colors.bg, fontWeight: '900' }}>✓</Text>}</View>
          </Pressable>
        </Card>
      )}

      <View style={s.buttons}>
        <Button
          title={r.day === today ? 'Stop tracking today' : 'Mark as day off'}
          onPress={async () => {
            await setDayOff(r.day, note, canHalf && half);
            onClose();
          }}
        />
      </View>
      <Text style={s.hint}>This day only.</Text>
    </Sheet>
  );
}

const s = StyleSheet.create({
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 17, fontWeight: '700', color: colors.text },
  small: { fontSize: 14, color: colors.sub, marginTop: 2 },
  buttons: { flexDirection: 'row', marginHorizontal: 16, marginTop: 4 },
  hint: { fontSize: 15, color: colors.sub, textAlign: 'center', marginTop: 12 },
  chips: { flexDirection: 'row', gap: 8, marginHorizontal: 16, marginBottom: 14, flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.line,
  },
  chipOn: { backgroundColor: colors.orange, borderColor: colors.orange },
  chipText: { fontSize: 16, fontWeight: '700', color: colors.text },
  check: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.silver,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.orange, borderColor: colors.orange },
});
