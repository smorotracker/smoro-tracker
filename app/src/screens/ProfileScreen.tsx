import { TAB_BAR_SPACE } from '../components/TabBar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Feather } from '@expo/vector-icons';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Avatar } from '../components/Avatar';
import { Logo } from '../components/Logo';
import { Sheet } from '../components/Sheet';
import { Button, Card, SectionTitle } from '../components/ui';
import { rates } from '../engine/rates';
import { RULES } from '../engine/rules';
import { dayKey, fmtMins, MIN } from '../engine/time';
import { makeBackup, unpackBackup } from '../services/backup';
import { loadRange } from '../services/days';
import { daysCsv } from '../engine/week';
import { fyStart } from '../engine/totals';
import { shareText } from '../services/share';
import { PRO_PRICE_SHORT, ProSheet } from '../components/ProSheet';
import { canLock, pickPhoto, unlock } from '../services/profile';
import { useApp } from '../state/AppState';
import { colors } from '../theme';

type TextField = 'profileName' | 'profileTrade' | 'profileAbn' | 'billTo';
const FIELDS: Record<TextField, { label: string; placeholder: string; multiline?: boolean }> = {
  profileName: { label: 'Name', placeholder: 'Your name' },
  profileTrade: { label: 'Trade', placeholder: 'e.g. Electrical apprentice' },
  profileAbn: { label: 'ABN', placeholder: 'Only if you invoice' },
  billTo: { label: 'Invoices go to', placeholder: 'Business name and address', multiline: true },
};

/** Profile: photo, account info, security, then everything that used to be the Settings tab. */
export function ProfileScreen({ onBack }: { onBack: () => void }) {
  const { settings, updateSettings, lastPing, now, canTrack, photo, setPhoto } = useApp();
  const [field, setField] = useState<TextField | null>(null);
  const [lockMsg, setLockMsg] = useState('');
  const [msg, setMsg] = useState('');
  const [toSettings, setToSettings] = useState(false);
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

  const toggleLock = async (on: boolean) => {
    setLockMsg('');
    if (!on) return void updateSettings({ lock: false });
    if (!(await canLock())) return setLockMsg(canTrack ? 'Set up Face ID or a passcode in iPhone Settings first.' : 'Face ID lock works in the iPhone app.');
    if (await unlock()) await updateSettings({ lock: true }); // check it works before turning it on
  };
  const changePhoto = async () => {
    const uri = await pickPhoto();
    if (uri) await setPhoto(uri);
  };

  const lastPingText = lastPing ? `${fmtMins((now - lastPing.t) / MIN)} ago` : '—';

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE }}>
      <View style={s.topBar}>
        <Pressable onPress={onBack} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back" style={s.back}>
          <Feather name="chevron-left" size={28} color={colors.orange} />
          <Text style={s.backText}>Back</Text>
        </Pressable>
        <Text style={s.topTitle}>Profile</Text>
        <View style={{ width: 70 }} />
      </View>

      <View style={s.me}>
        <Pressable onPress={changePhoto} accessibilityRole="button" accessibilityLabel={photo ? 'Change profile photo' : 'Add profile photo'}>
          <Avatar size={104} />
          <View style={s.camera}>
            <Feather name="camera" size={16} color={colors.bg} />
          </View>
        </Pressable>
        <Text style={s.meName}>{settings.profileName || 'Add your name'}</Text>
        <Text style={s.small}>{[settings.profileTrade, settings.pro ? 'Smoro Pro' : 'Free plan'].filter(Boolean).join(' · ')}</Text>
        {photo && (
          <Pressable onPress={() => void setPhoto(null)} hitSlop={8} accessibilityRole="button">
            <Text style={s.removePhoto}>Remove photo</Text>
          </Pressable>
        )}
      </View>

      <SectionTitle>Account info</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {(Object.keys(FIELDS) as TextField[]).map((f, i, all) => (
          <Pressable key={f} onPress={() => setField(f)} accessibilityRole="button" accessibilityLabel={`Edit ${FIELDS[f].label}`}>
            <Row
              label={FIELDS[f].label}
              right={
                <View style={s.valueWrap}>
                  <Text style={s.value} numberOfLines={1}>{settings[f] || 'Add'}</Text>
                  <Feather name="chevron-right" size={18} color={colors.sub} />
                </View>
              }
              last={i === all.length - 1}
            />
          </Pressable>
        ))}
      </Card>
      <Text style={s.note}>Saved on this phone only. Smoro has no sign-in, so there's no password to forget. Name, ABN and "Invoices go to" fill in your PDF timesheets.</Text>

      <SectionTitle>Security</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <Row label="Lock with Face ID" right={<Switch accessibilityLabel="Lock with Face ID" value={!!settings.lock} onValueChange={toggleLock} {...sw} />} last />
      </Card>
      <Text style={s.note}>{lockMsg || 'Asks for Face ID (or your passcode) each time you open Smoro. Tracking keeps running while locked.'}</Text>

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
      <View style={s.brand}>
        <Logo size={28} />
        <Text style={s.foot}>Smoro · Version 1.0.0</Text>
      </View>
      <TextSheet field={field} onClose={() => setField(null)} />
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

/** Edit one Account info field. */
function TextSheet({ field, onClose }: { field: TextField | null; onClose: () => void }) {
  const { settings, updateSettings } = useApp();
  const [text, setText] = useState('');
  const [openFor, setOpenFor] = useState<TextField | null>(null);
  if (field && openFor !== field) {
    setOpenFor(field);
    setText(settings[field] ?? '');
  }
  const close = () => {
    setOpenFor(null);
    onClose();
  };
  const f = field ? FIELDS[field] : null;
  return (
    <Sheet visible={!!field} title={f?.label ?? ''} onClose={close}>
      <Card>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={f?.placeholder}
          placeholderTextColor={colors.sub}
          style={[s.input, f?.multiline && { minHeight: 60, textAlignVertical: 'top' }]}
          multiline={f?.multiline}
          autoCapitalize={field === 'profileAbn' ? 'none' : 'words'}
          keyboardType={field === 'profileAbn' ? 'number-pad' : 'default'}
          autoFocus
          accessibilityLabel={f?.label}
        />
      </Card>
      <View style={s.buttons}>
        <Button
          title="Save"
          onPress={async () => {
            if (!field) return;
            await updateSettings({ [field]: text.trim() || undefined });
            close();
          }}
        />
      </View>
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
  brand: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 16 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingTop: 8, paddingBottom: 4 },
  back: { flexDirection: 'row', alignItems: 'center', width: 70 },
  backText: { color: colors.orange, fontSize: 17, fontWeight: '600' },
  topTitle: { fontSize: 17, fontWeight: '800', color: colors.text },
  me: { alignItems: 'center', gap: 6, paddingTop: 12, paddingBottom: 18 },
  camera: { position: 'absolute', right: 2, bottom: 2, width: 32, height: 32, borderRadius: 16, backgroundColor: colors.orange, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.bg },
  meName: { fontSize: 24, fontWeight: '800', color: colors.text, marginTop: 8 },
  removePhoto: { color: colors.sub, fontSize: 14, fontWeight: '600', marginTop: 4 },
  valueWrap: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1, maxWidth: '60%' },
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
  foot: { fontSize: 13, color: colors.sub, textAlign: 'center' },
  buttons: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 14 },
  chips: { flexDirection: 'row', gap: 8, marginHorizontal: 16, marginBottom: 14, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.line },
  chipOn: { backgroundColor: colors.orange, borderColor: colors.orange },
  chipText: { fontSize: 16, fontWeight: '700', color: colors.text },
  input: { fontSize: 17, color: colors.text, paddingVertical: 4 },
});

