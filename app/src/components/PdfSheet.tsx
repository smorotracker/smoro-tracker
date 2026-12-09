import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { PdfKind, weekPdfHtml } from '../engine/pdfHtml';
import { DayResult } from '../engine/types';
import { sharePdf } from '../services/pdf';
import { useApp } from '../state/AppState';
import { colors } from '../theme';
import { Sheet } from './Sheet';
import { Button } from './ui';

// Pro: a PDF timesheet for the boss, or an invoice if you bill for your hours.

export function PdfSheet({ days, visible, onClose }: { days: DayResult[]; visible: boolean; onClose: () => void }) {
  const { settings, updateSettings, today } = useApp();
  const [kind, setKind] = useState<PdfKind>('timesheet');
  const [name, setName] = useState('');
  const [abn, setAbn] = useState('');
  const [billTo, setBillTo] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!visible) return;
    setName(settings.profileName ?? '');
    setAbn(settings.profileAbn ?? '');
    setBillTo(settings.billTo ?? '');
    setMsg('');
  }, [visible, settings.profileName, settings.profileAbn, settings.billTo]);

  const make = async () => {
    await updateSettings({ profileName: name.trim() || undefined, profileAbn: abn.trim() || undefined, billTo: billTo.trim() || undefined });
    const html = weekPdfHtml(days, today, { kind, name: name.trim(), abn: abn.trim(), billTo: billTo.trim() });
    const r = await sharePdf(html, kind === 'invoice' ? 'Invoice' : 'Timesheet');
    if (r === 'failed') setMsg("Couldn't make the PDF. Try again.");
    else onClose();
  };

  return (
    <Sheet visible={visible} title="PDF" onClose={onClose}>
      <View style={s.seg}>
        {(['timesheet', 'invoice'] as const).map((k) => (
          <Pressable key={k} style={[s.segBtn, kind === k && s.segOn]} onPress={() => setKind(k)} accessibilityRole="button">
            <Text style={[s.segText, kind === k && { color: colors.bg }]}>{k === 'timesheet' ? 'Timesheet' : 'Invoice'}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={s.help}>{kind === 'timesheet' ? 'Each day with start, finish, lunch and hours. Good for the boss.' : 'Hours times your rates, with a total. For when you bill for your work.'}</Text>
      <Text style={s.label}>Your name</Text>
      <View style={s.box}>
        <TextInput value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor={colors.sub} style={s.input} />
      </View>
      {kind === 'invoice' && (
        <>
          <Text style={s.label}>ABN (if you have one)</Text>
          <View style={s.box}>
            <TextInput value={abn} onChangeText={setAbn} placeholder="12 345 678 901" placeholderTextColor={colors.sub} keyboardType="number-pad" style={s.input} />
          </View>
          <Text style={s.label}>Bill to</Text>
          <View style={s.box}>
            <TextInput value={billTo} onChangeText={setBillTo} placeholder="Business name and address" placeholderTextColor={colors.sub} style={[s.input, { minHeight: 60 }]} multiline />
          </View>
        </>
      )}
      <View style={s.buttons}>
        <Button title={kind === 'invoice' ? 'Make invoice PDF' : 'Make timesheet PDF'} onPress={make} />
      </View>
      {msg ? <Text style={s.msg}>{msg}</Text> : null}
    </Sheet>
  );
}

const s = StyleSheet.create({
  seg: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: 999, padding: 4, marginHorizontal: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.line },
  segBtn: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 999 },
  segOn: { backgroundColor: colors.orange },
  segText: { fontSize: 16, fontWeight: '800', color: colors.sub },
  help: { fontSize: 15, color: colors.sub, marginHorizontal: 20, marginBottom: 14, lineHeight: 21 },
  label: { fontSize: 15, fontWeight: '700', color: colors.sub, marginHorizontal: 20, marginBottom: 6 },
  box: { backgroundColor: colors.card, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 12, marginHorizontal: 16, marginBottom: 14, borderWidth: 1, borderColor: colors.line },
  input: { fontSize: 18, fontWeight: '600', color: colors.text, minWidth: 0 },
  buttons: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 14 },
  msg: { color: colors.amber, fontSize: 15, marginHorizontal: 20, fontWeight: '600' },
});
