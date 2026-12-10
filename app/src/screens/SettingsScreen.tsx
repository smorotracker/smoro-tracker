import { TAB_BAR_SPACE } from '../components/TabBar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Feather } from '@expo/vector-icons';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Logo } from '../components/Logo';
import { Sheet } from '../components/Sheet';
import { Button, Card, SectionTitle } from '../components/ui';
import { rates } from '../engine/rates';
import { RULES } from '../engine/rules';
import { dayKey, fmtMins, MIN } from '../engine/time';
import { PlaceKind } from '../engine/types';
import { makeBackup, unpackBackup } from '../services/backup';
import { loadRange } from '../services/days';
import { daysCsv } from '../engine/week';
import { fyStart } from '../engine/totals';
import { shareText } from '../services/share';
import { PRO_PRICE_SHORT, ProSheet } from '../components/ProSheet';
import { useApp } from '../state/AppState';
import { colors } from '../theme';

const KIND_LABEL: Record<PlaceKind, string> = { home: 'Home', shed: 'Worksite', wholesaler: 'Wholesaler' };

export function SettingsScreen() {
  const { settings, updateSettings, places, lastPing, now, canTrack, removePlace } = useApp();
  const [msg, setMsg] = useState('');
  const [toSettings, setToSettings] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [proOpen, setProOpen] = useState(false);
  const [dataMsg, setDataMsg] = useState('');
  const [rateOpen, setRateOpen] = useState(false);

  const exportCsv = async () => {
    setDataMsg('Getting your days…');
    const today = dayKey(Date.now());
    const csv = daysCsv(await loadRange(settings, fyStart(today), today));
    const r = await shareText(csv, 'Smoro hours');
    setDataMsg(r === 'copied' ? 'Copied. Paste it into Excel or Google Sheets.' : r === 'failed' ? "Couldn't export. Try again." : '');
  };

  const backup = async () => {
    const { text, days } = await makeBackup();
    const r = await shareText(text, 'Smoro backup');
    if (r === 'shared') setDataMsg(`Backup sent: ${days} day${days === 1 ? '' : 's'} of tracking.`);
    else if (r === 'copied') setDataMsg('Backup copied. Paste it into a note or email to yourself.');
    else if (r === 'failed') setDataMsg("Couldn't make the backup. Try again.");
  };
  const sw = { trackColor: { true: colors.orange, false: colors.line }, thumbColor: '#FFFFFF', activeThumbColor: '#FFFFFF' };

  const toggleTracking = async (on: boolean) => {
    setMsg('');
    const res = await updateSettings({ tracking: on });
    if (res === 'no-foreground' || res === 'no-background') setMsg('Location needs "Always". Change it in iPhone Settings › Smoro › Location.');
    if (res === 'no-precise') setMsg('Turn on Precise Location in iPhone Settings › Smoro › Location. Without it Smoro can\'t tell one site from the next.');
    if (res === 'unavailable') setMsg('Tracking only works in the iPhone app.');
    setToSettings(res === 'no-foreground' || res === 'no-background' || res === 'no-precise');
  };

  const lastPingText = lastPing ? `${fmtMins((now - lastPing.t) / MIN)} ago` : '—';

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE }}>
      <View style={s.header}>
        <Text style={s.h1}>Settings</Text>
      </View>

      <Card style={s.brand}>
        <Logo size={56} />
        <View>
          <Text style={s.brandName}>Smoro</Text>
          <Text style={s.small}>Work hours tracker</Text>
        </View>
      </Card>

      <SectionTitle>Tracking</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <Row
          label="Automatic tracking"
          right={<Switch accessibilityLabel="Automatic tracking" value={settings.tracking} onValueChange={toggleTracking} disabled={!canTrack || settings.demo} {...sw} />}
        />
        <Row label="Last ping" value={settings.demo ? 'Demo' : lastPingText} />
        <Row
          label="Demo data"
          right={<Switch accessibilityLabel="Demo data" value={settings.demo} onValueChange={(v) => void updateSettings({ demo: v })} disabled={!canTrack} {...sw} />}
          last
        />
      </Card>
      {!settings.demo && (
        <Text style={s.note}>
          {settings.tracking
            ? 'On: Smoro tracks your day by itself. You can still clock on and off on the Workday screen.'
            : 'Off: no GPS. Clock on and off yourself on the Workday screen.'}
        </Text>
      )}
      {msg ? <Text style={s.msg}>{msg}</Text> : null}
      {toSettings && (
        <Pressable onPress={() => void Linking.openSettings()} hitSlop={10} accessibilityRole="button" style={s.openSettings}>
          <Text style={s.openSettingsText}>Open iPhone Settings</Text>
        </Pressable>
      )}
      {settings.demo && <Text style={s.note}>Demo data is on. Turn it off to track for real.</Text>}

      <SectionTitle>Pay</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <Pressable onPress={() => setRateOpen(true)} accessibilityRole="button" accessibilityLabel="Change your pay rate">
          <Row
            label="Your rate"
            right={
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={s.value}>${rates().ordinary.toFixed(2)}/h</Text>
                <Feather name="edit-2" size={16} color={colors.orange} />
              </View>
            }
          />
        </Pressable>
        <Row label="Overtime" value={`$${(rates().overtime + 1e-9).toFixed(2)}/h · time and a half`} />
        <Row label="Overtime after" value={`${RULES.overtimeAfterMins / 60} h a day`} />
        <Row label="Pay week" value="Thu – Wed" last />
      </Card>

      <SectionTitle>Calendar</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <Row label="QLD public holidays" right={<Switch accessibilityLabel="QLD public holidays" value={settings.holidays} onValueChange={(v) => void updateSettings({ holidays: v })} {...sw} />} last />
      </Card>

      <SectionTitle>Reminders</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <Row
          label="On and off alerts"
          right={<Switch accessibilityLabel="On and off alerts" value={settings.shiftAlerts} onValueChange={(v) => void updateSettings({ shiftAlerts: v })} {...sw} />}
        />
        <Row
          label="Week check (Wed 5 pm)"
          right={<Switch accessibilityLabel="Week check reminder" value={settings.weekReminder} onValueChange={(v) => void updateSettings({ weekReminder: v })} {...sw} />}
          last
        />
      </Card>
      <Text style={s.note}>On and off alerts tell you Smoro saw you start and finish. Week check is a nudge on the last day of the pay week.</Text>

      <SectionTitle>Saved places</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {places.length === 0 && <Row label="None yet" value="" last />}
        {places.map((p, i) => (
          <Row
            key={p.id}
            label={p.name}
            right={
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Text style={s.value}>{KIND_LABEL[p.kind]}</Text>
                {!settings.demo && (
                  <Pressable onPress={() => removePlace(p.id)} hitSlop={10} accessibilityLabel={`Remove ${p.name}`} accessibilityRole="button">
                    <Text style={s.remove}>✕</Text>
                  </Pressable>
                )}
              </View>
            }
            last={i === places.length - 1}
          />
        ))}
      </Card>
      {!settings.demo && (
        <View style={s.buttons}>
          <Button title="Save where I am" kind="secondary" onPress={() => setAddOpen(true)} />
        </View>
      )}

      <SectionTitle>Smoro Pro</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <Pressable onPress={() => setProOpen(true)} accessibilityRole="button">
          <Row label={settings.pro ? 'Pro is on' : 'Get Pro'} value={settings.pro ? 'Preview' : PRO_PRICE_SHORT} last />
        </Pressable>
      </Card>

      <SectionTitle>Your data</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <Pressable onPress={backup} accessibilityRole="button">
          <Row label="Back up my data" right={<Feather name="share" size={20} color={colors.orange} />} />
        </Pressable>
        <Pressable onPress={() => setRestoreOpen(true)} accessibilityRole="button">
          <Row label="Restore a backup" right={<Feather name="download" size={20} color={colors.orange} />} />
        </Pressable>
        <Pressable onPress={exportCsv} accessibilityRole="button">
          <Row label="Hours for a spreadsheet" right={<Feather name="grid" size={20} color={colors.orange} />} last />
        </Pressable>
      </Card>
      <Text style={s.note}>{dataMsg || 'Your hours stay on this phone. Send a backup to yourself now and then.'}</Text>

      <Pressable onPress={() => void updateSettings({ onboarded: false })} style={s.again} accessibilityRole="button">
        <Text style={s.againText}>Show welcome screens</Text>
      </Pressable>
      <Text style={s.foot}>Version 1.0.0</Text>
      <AddPlaceSheet visible={addOpen} onClose={() => setAddOpen(false)} />
      <RestoreSheet visible={restoreOpen} onClose={() => setRestoreOpen(false)} />
      <ProSheet visible={proOpen} onClose={() => setProOpen(false)} />
      <RateSheet visible={rateOpen} onClose={() => setRateOpen(false)} />
    </ScrollView>
  );
}

function RestoreSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { reload } = useApp();
  const [text, setText] = useState('');
  const [sure, setSure] = useState(false);
  const [err, setErr] = useState('');

  const close = () => {
    setText('');
    setSure(false);
    setErr('');
    onClose();
  };

  const restore = async () => {
    const r = unpackBackup(text.trim());
    if ('error' in r) return setErr(r.error);
    if (!sure) return setSure(true);
    try {
      await AsyncStorage.multiSet(r.pairs);
    } catch {
      return setErr("Couldn't save it. Nothing was changed.");
    }
    await reload();
    close();
  };

  return (
    <Sheet visible={visible} title="Restore a backup" onClose={close}>
      <Text style={[s.note, { marginTop: 0 }]}>Paste the backup text you sent yourself.</Text>
      <Card>
        <TextInput
          value={text}
          onChangeText={(v) => {
            setText(v);
            setSure(false);
            setErr('');
          }}
          placeholder='{"app":"smoro", ...}'
          placeholderTextColor={colors.sub}
          style={[s.input, { minHeight: 120, textAlignVertical: 'top' }]}
          multiline
          autoCorrect={false}
          autoCapitalize="none"
        />
      </Card>
      {sure && <Text style={s.msg}>Days in the backup replace the same days on this phone. Tap again to go ahead.</Text>}
      <View style={s.buttons}>
        <Button title={sure ? 'Yes, restore' : 'Restore'} onPress={restore} />
      </View>
      {err ? <Text style={s.msg}>{err}</Text> : null}
    </Sheet>
  );
}

/** Set your own hourly rate (before tax). Overtime follows at time and a half. */
function RateSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { settings, updateSettings } = useApp();
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const close = () => {
    setText('');
    setErr('');
    onClose();
  };
  return (
    <Sheet visible={visible} title="Your pay rate" onClose={close}>
      <Text style={[s.note, { marginHorizontal: 20 }]}>Your ordinary hourly rate before tax. It's on your payslip or your award.</Text>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={s.label}>$</Text>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={rates().ordinary.toFixed(2)}
            keyboardType="decimal-pad"
            style={[s.input, { flex: 1, minWidth: 0 }]}
            autoFocus
          />
          <Text style={s.value}>an hour</Text>
        </View>
      </Card>
      <View style={s.buttons}>
        <Button
          title="Save"
          onPress={async () => {
            const n = Number(text.replace(/[$,\s]/g, ''));
            if (!(n > 0 && n < 1000)) return setErr('Type your rate, like 24.50');
            await updateSettings({ payRate: Math.round(n * 100) / 100 });
            close();
          }}
        />
      </View>
      {settings.payRate !== undefined && (
        <Pressable
          onPress={async () => {
            await updateSettings({ payRate: undefined });
            close();
          }}
          style={s.again}
          accessibilityRole="button"
        >
          <Text style={s.againText}>Use the default rate (${RULES.ordinaryRate.toFixed(2)})</Text>
        </Pressable>
      )}
      {err ? <Text style={s.msg}>{err}</Text> : null}
    </Sheet>
  );
}

function AddPlaceSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { addPlaceHere } = useApp();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<PlaceKind>('home');
  const [err, setErr] = useState('');

  return (
    <Sheet visible={visible} title="Save this spot" onClose={onClose}>
      <SectionTitle>Type</SectionTitle>
      <View style={s.chips}>
        {(['home', 'shed', 'wholesaler'] as PlaceKind[]).map((k) => (
          <Pressable
            key={k}
            onPress={() => {
              setKind(k);
              if (!name || ['Home', 'Shed'].includes(name)) setName(k === 'home' ? 'Home' : k === 'shed' ? 'Shed' : '');
            }}
            style={[s.chip, kind === k && s.chipOn]}
          >
            <Text style={[s.chipText, kind === k && { color: colors.bg }]}>{KIND_LABEL[k]}</Text>
          </Pressable>
        ))}
      </View>
      <SectionTitle>Name</SectionTitle>
      <Card>
        <TextInput value={name} onChangeText={setName} placeholder="e.g. L&H" style={s.input} autoCapitalize="words" />
      </Card>
      <View style={s.buttons}>
        <Button
          title="Save"
          onPress={async () => {
            if (!name.trim()) return setErr('Add a name');
            const ok = await addPlaceHere(name.trim(), kind);
            if (!ok) return setErr('Could not get your location');
            setName('');
            setErr('');
            onClose();
          }}
        />
      </View>
      {err ? <Text style={s.msg}>{err}</Text> : null}
    </Sheet>
  );
}

function Row({ label, value, right, last }: { label: string; value?: string; right?: React.ReactNode; last?: boolean }) {
  return (
    <View style={[s.row, !last && s.divider]}>
      <Text style={s.label}>{label}</Text>
      {right ?? <Text style={s.value}>{value}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 14 },
  h1: { fontSize: 34, fontWeight: '800', color: colors.text },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  brandName: { fontSize: 24, fontWeight: '900', color: colors.text },
  small: { fontSize: 14, color: colors.sub },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 50 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.silver },
  label: { fontSize: 17, color: colors.text, fontWeight: '600' },
  value: { fontSize: 17, color: colors.sub },
  remove: { fontSize: 16, color: colors.sub, fontWeight: '700' },
  msg: { fontSize: 15, color: colors.amber, marginHorizontal: 32, marginTop: -6, marginBottom: 12, fontWeight: '600' },
  openSettings: { marginHorizontal: 32, marginTop: -4, marginBottom: 16 },
  openSettingsText: { color: colors.orange, fontSize: 16, fontWeight: '700' },
  note: { fontSize: 14, color: colors.sub, marginHorizontal: 32, marginTop: -6, marginBottom: 18, lineHeight: 19 },
  again: { alignSelf: 'center', padding: 8, marginTop: 8 },
  againText: { color: colors.orange, fontSize: 16, fontWeight: '700' },
  foot: { fontSize: 13, color: colors.sub, textAlign: 'center', marginTop: 16 },
  buttons: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 14 },
  chips: { flexDirection: 'row', gap: 8, marginHorizontal: 16, marginBottom: 14, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.line },
  chipOn: { backgroundColor: colors.orange, borderColor: colors.orange },
  chipText: { fontSize: 16, fontWeight: '700', color: colors.text },
  input: { fontSize: 17, color: colors.text, paddingVertical: 4 },
});

