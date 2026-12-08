import { Feather } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { payWeekStart } from '../engine/time';
import { timesheetText } from '../engine/week';
import { makeBackup } from '../services/backup';
import { shareText } from '../services/share';
import { useApp, useDay } from '../state/AppState';
import { useWeek } from '../state/useWeek';
import { colors } from '../theme';
import { NoteSheet } from './NoteCard';
import { Sheet } from './Sheet';

// The "…" button: the few things you might want from anywhere.

export function QuickSheet({ visible, onClose, onHistory }: { visible: boolean; onClose: () => void; onHistory: () => void }) {
  const { today } = useApp();
  const r = useDay(today);
  const days = useWeek(payWeekStart(today));
  const [noteOpen, setNoteOpen] = useState(false);
  const [msg, setMsg] = useState('');

  const done = (text: string) => setMsg(text);
  const close = () => {
    setMsg('');
    onClose();
  };

  return (
    <>
      <Sheet visible={visible && !noteOpen} title="Quick actions" onClose={close}>
        <View style={s.list}>
          <Item
            icon="edit-3"
            title="Add a note for today"
            onPress={() => {
              setMsg('');
              setNoteOpen(true);
            }}
          />
          <Item
            icon="share"
            title="Send this week's timesheet"
            onPress={async () => {
              if (!days) return;
              const res = await shareText(timesheetText(days, today), 'Timesheet');
              if (res === 'copied') done('Timesheet copied. Paste it in a text or email.');
              else if (res === 'failed') done("Couldn't share. Try again.");
            }}
          />
          <Item
            icon="dollar-sign"
            title="Check a payslip"
            onPress={() => {
              close();
              onHistory();
            }}
          />
          <Item
            icon="save"
            title="Back up my data"
            last
            onPress={async () => {
              const b = await makeBackup();
              const res = await shareText(b.text, 'Smoro backup');
              if (res === 'copied') done('Backup copied. Paste it into a note or email to yourself.');
              else if (res === 'failed') done("Couldn't make the backup. Try again.");
            }}
          />
        </View>
        {msg ? <Text style={s.msg}>{msg}</Text> : null}
      </Sheet>
      {r && (
        <NoteSheet
          r={r}
          visible={noteOpen}
          onClose={() => {
            setNoteOpen(false);
            close();
          }}
        />
      )}
    </>
  );
}

function Item({ icon, title, onPress, last }: { icon: keyof typeof Feather.glyphMap; title: string; onPress: () => void; last?: boolean }) {
  return (
    <Pressable style={({ pressed }) => [s.item, !last && s.divider, pressed && { opacity: 0.7 }]} onPress={onPress} accessibilityRole="button">
      <View style={s.icon}>
        <Feather name={icon} size={20} color={colors.orange} />
      </View>
      <Text style={s.title}>{title}</Text>
      <Feather name="chevron-right" size={20} color={colors.sub} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  list: { backgroundColor: colors.card, borderRadius: 20, marginHorizontal: 16, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.line },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.silver },
  icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.pill, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 18, fontWeight: '700', color: colors.text },
  msg: { color: colors.orange, fontSize: 15, marginHorizontal: 20, marginTop: 14, fontWeight: '600' },
});
