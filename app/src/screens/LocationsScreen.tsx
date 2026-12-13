import { Feather } from '@expo/vector-icons';
import { Body } from '../components/HomeSheet';
import { useFocusOn } from '../components/MapShell';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ProfileButton } from '../components/Avatar';
import { Sheet } from '../components/Sheet';
import { Button, Card, SectionTitle } from '../components/ui';
import { Place, PlaceKind } from '../engine/types';
import { brandsFor, WHOLESALER_BRANDS } from '../engine/wholesalers';
import { useApp } from '../state/AppState';
import { colors } from '../theme';

export const KIND_LABEL: Record<PlaceKind, string> = { home: 'Home', shed: 'Worksite', wholesaler: 'Supplier' };
const KIND_ICON: Record<PlaceKind, keyof typeof Feather.glyphMap> = { home: 'home', shed: 'tool', wholesaler: 'shopping-cart' };
const KINDS: PlaceKind[] = ['home', 'shed', 'wholesaler'];
const RADII = [50, 75, 100, 150, 200, 300];

/** Saved places: Home, your base (shed, depot, workshop), suppliers. Smoro knows you're there when you're inside the circle. */
export function LocationsScreen() {
  const { places, settings } = useApp();
  const [edit, setEdit] = useState<Place | null>(null);
  const focusOn = useFocusOn();
  const [addOpen, setAddOpen] = useState(false);

  return (
    <Body>
      <View style={s.header}>
        <Text style={s.h1}>Locations</Text>
        <ProfileButton />
      </View>
      <Text style={s.intro}>Places you go often. Smoro uses them to tell home, your base (shed, depot or workshop) and supply runs apart from jobs.</Text>

      {places.length === 0 ? (
        <Card style={s.empty}>
          <Feather name="map-pin" size={28} color={colors.sub} />
          <Text style={s.emptyText}>No saved places yet. Stand at home or your base (shed, depot or workshop) and tap "Save where I am".</Text>
        </Card>
      ) : (
        <Card style={{ paddingVertical: 4 }}>
          {places.map((p, i) => (
            <Pressable
              key={p.id}
              onPress={() => {
                focusOn({ lat: p.lat, lon: p.lon }); // the map glides to it
                setEdit(p);
              }}
              style={[s.row, i < places.length - 1 && s.divider]}
              accessibilityRole="button"
              accessibilityLabel={`${p.name}, ${KIND_LABEL[p.kind]}, ${p.radius} metres. Edit`}
            >
              <View style={s.icon}>
                <Feather name={KIND_ICON[p.kind]} size={20} color={colors.orange} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.name} numberOfLines={1}>{p.name}</Text>
                <Text style={s.sub}>{KIND_LABEL[p.kind]} · {p.radius} m</Text>
              </View>
              <Feather name="chevron-right" size={20} color={colors.sub} />
            </Pressable>
          ))}
        </Card>
      )}

      <View style={s.buttons}>
        <Button title="Save where I am" onPress={() => setAddOpen(true)} />
      </View>
      {settings.demo && <Text style={s.note}>Demo data is on: changes here only affect the demo.</Text>}

      <SuppliersCard />

      <EditPlaceSheet place={edit} onClose={() => setEdit(null)} />
      <AddPlaceSheet visible={addOpen} onClose={() => setAddOpen(false)} />
    </Body>
  );
}

/** Supplier brands Smoro looks for when you stop somewhere new. Defaults suit sparkies and plumbers. */
function SuppliersCard() {
  const { settings, updateSettings } = useApp();
  const [text, setText] = useState('');
  const brands = brandsFor(settings);
  const save = (next: string[]) => void updateSettings({ wsBrands: next.length ? next : undefined });
  const add = () => {
    const b = text.trim();
    if (!b || brands.some((x) => x.toLowerCase() === b.toLowerCase())) return setText('');
    save([...brands, b]);
    setText('');
  };
  return (
    <>
      <SectionTitle>Suppliers Smoro looks for</SectionTitle>
      <View style={s.chips}>
        {brands.map((b) => (
          <Pressable key={b} onPress={() => save(brands.filter((x) => x !== b))} style={[s.chip, s.brandChip]} accessibilityRole="button" accessibilityLabel={`Remove ${b}`}>
            <Text style={s.chipText}>{b}</Text>
            <Feather name="x" size={14} color={colors.sub} />
          </Pressable>
        ))}
      </View>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={add}
          placeholder="Add a supplier name"
          placeholderTextColor={colors.sub}
          style={[s.input, { flex: 1 }]}
          returnKeyType="done"
          accessibilityLabel="Add a supplier"
        />
        <Pressable onPress={add} accessibilityRole="button" accessibilityLabel="Add">
          <Feather name="plus-circle" size={24} color={colors.orange} />
        </Pressable>
      </Card>
      <Text style={s.note}>
        Stop a few minutes at one of these and Smoro asks if it was a supply run. Tap a name to remove it.
        {settings.wsBrands ? '' : ' These are the starting list.'}
      </Text>
      {settings.wsBrands && (
        <Pressable onPress={() => save([])} style={{ alignSelf: 'center', padding: 8 }} accessibilityRole="button">
          <Text style={{ color: colors.orange, fontSize: 16, fontWeight: '700' }}>Reset to the starting list ({WHOLESALER_BRANDS.length})</Text>
        </Pressable>
      )}
    </>
  );
}

function KindChips({ kind, onChange }: { kind: PlaceKind; onChange: (k: PlaceKind) => void }) {
  return (
    <View style={s.chips}>
      {KINDS.map((k) => (
        <Pressable key={k} onPress={() => onChange(k)} style={[s.chip, kind === k && s.chipOn]} accessibilityRole="radio" accessibilityState={{ selected: kind === k }}>
          <Text style={[s.chipText, kind === k && { color: colors.bg }]}>{KIND_LABEL[k]}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function EditPlaceSheet({ place, onClose }: { place: Place | null; onClose: () => void }) {
  const { updatePlace, removePlace } = useApp();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<PlaceKind>('home');
  const [radius, setRadius] = useState(100);
  const [sure, setSure] = useState(false);
  const [err, setErr] = useState('');
  const [openFor, setOpenFor] = useState<string | null>(null);

  // Fill the form each time a place is opened.
  if (place && openFor !== place.id) {
    setOpenFor(place.id);
    setName(place.name);
    setKind(place.kind);
    setRadius(place.radius);
    setSure(false);
    setErr('');
  }
  const close = () => {
    setOpenFor(null);
    onClose();
  };

  return (
    <Sheet visible={!!place} title="Edit place" onClose={close}>
      <SectionTitle>Name</SectionTitle>
      <Card>
        <TextInput value={name} onChangeText={setName} placeholder="e.g. L&H" placeholderTextColor={colors.sub} style={s.input} autoCapitalize="words" accessibilityLabel="Place name" />
      </Card>
      <SectionTitle>Type</SectionTitle>
      <KindChips kind={kind} onChange={setKind} />
      <SectionTitle>Radius</SectionTitle>
      <View style={s.chips}>
        {RADII.map((m) => (
          <Pressable key={m} onPress={() => setRadius(m)} style={[s.chip, radius === m && s.chipOn]} accessibilityRole="radio" accessibilityState={{ selected: radius === m }}>
            <Text style={[s.chipText, radius === m && { color: colors.bg }]}>{m} m</Text>
          </Pressable>
        ))}
      </View>
      <Text style={s.note}>
        {radius < 100
          ? 'Small circle: good for a shop next to other shops. iPhone may notice you arrive a little later.'
          : 'You count as "here" anywhere inside this circle. 100 m suits most places.'}
      </Text>
      <View style={s.buttons}>
        <Button
          title="Save"
          onPress={async () => {
            if (!place) return;
            if (!name.trim()) return setErr('Add a name');
            await updatePlace(place.id, { name: name.trim(), kind, radius });
            close();
          }}
        />
      </View>
      {err ? <Text style={s.msg}>{err}</Text> : null}
      <Pressable
        onPress={async () => {
          if (!place) return;
          if (!sure) return setSure(true);
          await removePlace(place.id);
          close();
        }}
        style={s.remove}
        accessibilityRole="button"
      >
        <Text style={s.removeText}>{sure ? 'Tap again to remove' : 'Remove this place'}</Text>
      </Pressable>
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
      <KindChips
        kind={kind}
        onChange={(k) => {
          setKind(k);
          if (!name || ['Home', 'Shed'].includes(name)) setName(k === 'home' ? 'Home' : k === 'shed' ? 'Shed' : '');
        }}
      />
      <SectionTitle>Name</SectionTitle>
      <Card>
        <TextInput value={name} onChangeText={setName} placeholder="e.g. L&H" placeholderTextColor={colors.sub} style={s.input} autoCapitalize="words" accessibilityLabel="Place name" />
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

const s = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  h1: { fontSize: 34, fontWeight: '800', color: colors.text },
  intro: { fontSize: 15, color: colors.sub, marginHorizontal: 20, marginBottom: 16, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.silver },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.orangeSoft, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 17, fontWeight: '700', color: colors.text },
  sub: { fontSize: 15, color: colors.sub, marginTop: 2 },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 24 },
  emptyText: { fontSize: 15, color: colors.sub, textAlign: 'center', lineHeight: 20 },
  buttons: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 14, marginTop: 4 },
  note: { fontSize: 14, color: colors.sub, marginHorizontal: 32, marginTop: -4, marginBottom: 16, lineHeight: 19 },
  msg: { fontSize: 15, color: colors.amber, marginHorizontal: 32, marginBottom: 12, fontWeight: '600' },
  chips: { flexDirection: 'row', gap: 8, marginHorizontal: 16, marginBottom: 14, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.line },
  chipOn: { backgroundColor: colors.orange, borderColor: colors.orange },
  brandChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8 },
  chipText: { fontSize: 16, fontWeight: '700', color: colors.text },
  input: { fontSize: 17, color: colors.text, paddingVertical: 4 },
  remove: { alignSelf: 'center', padding: 10 },
  removeText: { color: '#F87171', fontSize: 16, fontWeight: '700' },
});
