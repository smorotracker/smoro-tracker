import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Logo } from '../components/Logo';
import { PlaceCheckSheet } from '../components/PlaceCheckSheet';
import { Sheet } from '../components/Sheet';
import { Button, Card, SectionTitle } from '../components/ui';
import { RULES } from '../engine/rules';
import { fmtMins, MIN } from '../engine/time';
import { Place, PlaceKind } from '../engine/types';
import { useApp } from '../state/AppState';
import { colors } from '../theme';

const KIND_LABEL: Record<PlaceKind, string> = { home: 'Home', shed: 'Worksite', wholesaler: 'Wholesaler' };

export function SettingsScreen() {
  const { settings, updateSettings, places, lastPing, now, canTrack, removePlace } = useApp();
  const [msg, setMsg] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [checking, setChecking] = useState<Place | null>(null);
  const pending = places.filter((p) => p.pending);
  const saved = places.filter((p) => !p.pending);
  const sw = { trackColor: { true: colors.orange, false: colors.line } };

  const toggleTracking = async (on: boolean) => {
    setMsg('');
    const res = await updateSettings({ tracking: on });
    if (res === 'no-foreground' || res === 'no-background') setMsg('Location needs "Always". Change it in iPhone Settings › Smoro › Location.');
    if (res === 'unavailable') setMsg('Tracking only works in the iPhone app.');
  };

  const lastPingText = lastPing ? `${fmtMins((now - lastPing.t) / MIN)} ago` : '—';

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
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
                  <Text style={s.remove}>✕</Text>
                </Pressable>
              </View>
            }
            last={i === saved.length - 1}
          />
        ))}
      </Card>
      {!settings.demo && (
        <View style={s.buttons}>
          <Button title="Save where I am" kind="secondary" onPress={() => setAddOpen(true)} />
        </View>
      )}

      <Text style={s.foot}>Version 1.0.0</Text>
      <AddPlaceSheet visible={addOpen} onClose={() => setAddOpen(false)} />
      <PlaceCheckSheet place={checking} onClose={() => setChecking(null)} />
    </ScrollView>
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
            <Text style={[s.chipText, kind === k && { color: '#fff' }]}>{KIND_LABEL[k]}</Text>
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
  redDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#E5322D' },
  chev: { fontSize: 24, color: colors.silver, fontWeight: '600' },
  remove: { fontSize: 16, color: colors.sub, fontWeight: '700' },
  msg: { fontSize: 15, color: colors.amber, marginHorizontal: 32, marginTop: -6, marginBottom: 12, fontWeight: '600' },
  note: { fontSize: 14, color: colors.sub, marginHorizontal: 32, marginTop: -6, marginBottom: 12 },
  foot: { fontSize: 13, color: colors.sub, textAlign: 'center', marginTop: 16 },
  buttons: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 14 },
  chips: { flexDirection: 'row', gap: 8, marginHorizontal: 16, marginBottom: 14, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.line },
  chipOn: { backgroundColor: colors.black, borderColor: colors.black },
  chipText: { fontSize: 16, fontWeight: '700', color: colors.text },
  input: { fontSize: 17, color: colors.text, paddingVertical: 4 },
});

