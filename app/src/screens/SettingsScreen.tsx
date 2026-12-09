import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Logo } from '../components/Logo';
import { PlaceCheckSheet } from '../components/PlaceCheckSheet';
import { TrashIcon } from '../components/icons';
import { Sheet } from '../components/Sheet';
import { TAB_BAR_SPACE } from '../components/TabBar';
import { Button, Card, SectionTitle } from '../components/ui';
import { RULES } from '../engine/rules';
import { fmtMins, MIN } from '../engine/time';
import { Place, PlaceKind } from '../engine/types';
import { makeStore } from '../services/store';
import { useApp } from '../state/AppState';
import { colors } from '../theme';

const KIND_LABEL: Record<PlaceKind, string> = { home: 'Home', shed: 'Worksite', wholesaler: 'Wholesaler' };

export function SettingsScreen() {
  const { settings, updateSettings, places, lastPing, now, today, version, canTrack, removePlace } = useApp();
  const health = useHealth(settings.demo, today, version);
  const [msg, setMsg] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [checking, setChecking] = useState<Place | null>(null);
  const pending = places.filter((p) => p.pending);
  const saved = places.filter((p) => !p.pending);
  const sw = { trackColor: { true: colors.accent, false: colors.border } };

  const toggleTracking = async (on: boolean) => {
    setMsg('');
    const res = await updateSettings({ tracking: on });
    if (res === 'no-foreground' || res === 'no-background') setMsg('Location needs "Always". Change it in iPhone Settings › Smoro › Location.');
    if (res === 'unavailable') setMsg('Tracking only works in the iPhone app.');
  };

  const lastPingText = lastPing ? `${fmtMins((now - lastPing.t) / MIN)} ago` : '—';

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE }} keyboardShouldPersistTaps="handled">
      <View style={s.header}>
        <Text style={s.h1}>Settings</Text>
      </View>

      {pending.length > 0 && (
        <>
          <SectionTitle>To check</SectionTitle>
          <Card style={{ paddingVertical: 4 }}>
            {pending.map((p, i) => (
              <Pressable key={p.id} onPress={() => setChecking(p)} style={[s.row, i < pending.length - 1 && s.divider]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={s.redDot} />
                  <View>
                    <Text style={s.label}>{p.name}</Text>
                    <Text style={s.small}>New wholesaler · tap to check</Text>
                  </View>
                </View>
                <Text style={s.chev}>›</Text>
              </Pressable>
            ))}
          </Card>
        </>
      )}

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
          label="Location tracking"
          right={<Switch value={settings.tracking} onValueChange={toggleTracking} disabled={!canTrack || settings.demo} {...sw} />}
        />
        <Row label="Last ping" value={settings.demo ? 'Demo' : lastPingText} />
        {!settings.demo && <Row label="Pings today" value={String(health.count)} />}
        {!settings.demo && <Row label="GPS accuracy" value={health.avgAcc === null ? '—' : `±${health.avgAcc} m`} />}
        <Row
          label="Demo data"
          right={<Switch value={settings.demo} onValueChange={(v) => void updateSettings({ demo: v })} disabled={!canTrack} {...sw} />}
          last
        />
      </Card>
      {msg ? <Text style={s.msg}>{msg}</Text> : null}
      {settings.demo && <Text style={s.note}>Demo data is on. Turn it off to track for real.</Text>}

      <SectionTitle>Pay</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <Row label="Ordinary" value={`$${RULES.ordinaryRate.toFixed(2)}/h`} />
        <Row label="Overtime" value={`$${RULES.overtimeRate.toFixed(3)}/h`} />
        <Row label="Overtime after" value={`${RULES.overtimeAfterMins / 60} h a day`} />
        <Row label="Pay week" value="Thu – Wed" last />
      </Card>

      <SectionTitle>Calendar</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <Row label="QLD public holidays" right={<Switch value={settings.holidays} onValueChange={(v) => void updateSettings({ holidays: v })} {...sw} />} last />
      </Card>

      <SectionTitle>Saved places</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {saved.length === 0 && <Row label="None yet" value="" last />}
        {saved.map((p, i) => (
          <Row
            key={p.id}
            label={p.name}
            right={
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Text style={s.value}>{KIND_LABEL[p.kind]}</Text>
                <Pressable onPress={() => removePlace(p.id)} hitSlop={10} accessibilityLabel={`Remove ${p.name}`}>
                  <TrashIcon color={colors.sub} />
                </Pressable>
              </View>
            }
            last={i === saved.length - 1}
          />
        ))}
      </Card>
      <View style={s.buttons}>
        <Button title="+ Add a place" kind="secondary" onPress={() => setAddOpen(true)} />
      </View>

      <BrandsCard />

      <Text style={s.foot}>Version 1.0.0</Text>
      <AddPlaceSheet visible={addOpen} onClose={() => setAddOpen(false)} />
      <PlaceCheckSheet place={checking} onClose={() => setChecking(null)} />
    </ScrollView>
  );
}

/** Today's pings and average GPS accuracy (from the Muse tracker's health card). */
function useHealth(demo: boolean, today: string, version: number) {
  const [h, setH] = useState<{ count: number; avgAcc: number | null }>({ count: 0, avgAcc: null });
  useEffect(() => {
    if (demo) return;
    let live = true;
    makeStore(false)
      .getPings(today)
      .then((ps) => {
        const accs = ps.map((p) => p.acc).filter((a): a is number => typeof a === 'number');
        if (live) setH({ count: ps.length, avgAcc: accs.length ? Math.round(accs.reduce((a, b) => a + b, 0) / accs.length) : null });
      });
    return () => {
      live = false;
    };
  }, [demo, today, version]);
  return h;
}

/** "Wholesalers to look for" (from the Muse tracker). Brand names only, not places. */
function BrandsCard() {
  const { brands, addBrand, removeBrand } = useApp();
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const add = async () => {
    const res = await addBrand(name);
    if (res === 'empty') return setErr('Type a brand name');
    if (res === 'have') return setErr('Already on the list');
    setName('');
    setErr('');
  };
  return (
    <>
      <SectionTitle>Wholesalers to look for</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {brands.length === 0 && <Row label="None" value="" />}
        {brands.map((b) => (
          <Row
            key={b}
            label={b}
            right={
              <Pressable onPress={() => removeBrand(b)} hitSlop={10} accessibilityLabel={`Remove brand ${b}`}>
                <TrashIcon color={colors.sub} />
              </Pressable>
            }
          />
        ))}
        <View style={[s.row, { gap: 10 }]}>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="e.g. Rexel"
            placeholderTextColor={colors.sub}
            style={[s.input, { flex: 1 }]}
            autoCapitalize="words"
            onSubmitEditing={add}
          />
          <Button title="Add" small onPress={add} />
        </View>
      </Card>
      {err ? <Text style={s.msg}>{err}</Text> : <Text style={s.note}>Found by itself when you stop at one.</Text>}
    </>
  );
}

function AddPlaceSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { addPlace, brands } = useApp();
  const [name, setName] = useState('Home');
  const [kind, setKind] = useState<PlaceKind>('home');
  const [where, setWhere] = useState<'here' | 'address'>('here');
  const [address, setAddress] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const pickKind = (k: PlaceKind) => {
    setKind(k);
    setName(k === 'home' ? 'Home' : k === 'shed' ? 'Shed' : '');
  };

  const save = async () => {
    if (!name.trim()) return setErr('Add a name');
    if (where === 'address' && !address.trim()) return setErr('Type the address');
    setBusy(true);
    const res = await addPlace(name.trim(), kind, where === 'here' ? 'here' : { address });
    setBusy(false);
    if (res === 'no-location') return setErr('Could not get your location');
    if (res === 'not-found') return setErr('Address not found. Check it and try again.');
    setAddress('');
    setErr('');
    setWhere('here');
    pickKind('home');
    onClose();
  };

  return (
    <Sheet visible={visible} title="Add a place" onClose={onClose}>
      <SectionTitle>Type</SectionTitle>
      <View style={s.chips}>
        {(['home', 'shed', 'wholesaler'] as PlaceKind[]).map((k) => (
          <Chip key={k} text={KIND_LABEL[k]} on={kind === k} onPress={() => pickKind(k)} />
        ))}
      </View>

      <SectionTitle>Name</SectionTitle>
      {kind === 'wholesaler' && (
        <View style={s.chips}>
          {brands.map((b) => (
            <Chip key={b} text={b} on={name === b} onPress={() => setName(b)} />
          ))}
        </View>
      )}
      <Card>
        <TextInput value={name} onChangeText={setName} placeholder="Name" placeholderTextColor={colors.sub} style={s.input} autoCapitalize="words" />
      </Card>

      <SectionTitle>Where</SectionTitle>
      <View style={s.chips}>
        <Chip text="Where I am now" on={where === 'here'} onPress={() => setWhere('here')} />
        <Chip text="Type an address" on={where === 'address'} onPress={() => setWhere('address')} />
      </View>
      {where === 'address' && (
        <Card>
          <TextInput
            value={address}
            onChangeText={setAddress}
            placeholder="e.g. 12 Smith St, Capalaba"
            placeholderTextColor={colors.sub}
            style={s.input}
            autoCapitalize="words"
          />
        </Card>
      )}

      <View style={s.buttons}>
        <Button title={busy ? 'Saving…' : 'Save'} onPress={save} />
      </View>
      {err ? <Text style={s.msg}>{err}</Text> : null}
    </Sheet>
  );
}

function Chip({ text, on, onPress }: { text: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, on && s.chipOn]}>
      <Text style={[s.chipText, on && { color: colors.accentInk }]}>{text}</Text>
    </Pressable>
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
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  label: { fontSize: 17, color: colors.text, fontWeight: '600' },
  value: { fontSize: 17, color: colors.sub },
  redDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#E5322D' },
  chev: { fontSize: 24, color: colors.border, fontWeight: '600' },
  msg: { fontSize: 15, color: colors.amber, marginHorizontal: 32, marginTop: -6, marginBottom: 12, fontWeight: '600' },
  note: { fontSize: 14, color: colors.sub, marginHorizontal: 32, marginTop: -6, marginBottom: 12 },
  foot: { fontSize: 13, color: colors.sub, textAlign: 'center', marginTop: 16 },
  buttons: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 14 },
  chips: { flexDirection: 'row', gap: 8, marginHorizontal: 16, marginBottom: 14, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.border },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { fontSize: 16, fontWeight: '700', color: colors.text },
  input: { fontSize: 17, color: colors.text, paddingVertical: 4 },
});

