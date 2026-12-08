import * as Location from 'expo-location';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import type { PlaceKind, SavedPlace } from '../engine';
import { isTracking, requestPermissions, startTracking, stopTracking, updateGeofences } from '../location/tracking';
import { loadSettings, saveSettings, type AppSettings } from '../storage/events';
import { GREY, INK, MUTED, ORANGE } from '../ui/format';

const KINDS: { kind: PlaceKind; label: string; radius: number }[] = [
  { kind: 'home', label: 'Home', radius: 150 },
  { kind: 'shed', label: 'Shed', radius: 150 },
  { kind: 'wholesaler', label: 'Wholesaler', radius: 60 },
  { kind: 'saved', label: 'Other', radius: 100 },
];

export default function Places() {
  const [s, setS] = useState<AppSettings | null>(null);
  const [tracking, setTracking] = useState(false);
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');

  useFocusEffect(
    useCallback(() => {
      loadSettings().then(setS);
      isTracking().then(setTracking).catch(() => setTracking(false));
    }, []),
  );

  if (!s) return null;

  const update = async (next: AppSettings) => {
    setS(next);
    await saveSettings(next);
    if (tracking) await updateGeofences(next.places);
  };

  const toggleTracking = async (on: boolean) => {
    if (on) {
      if (!(await requestPermissions())) {
        setMsg('Smoro needs "Always" location to track in the background. Turn it on in Settings.');
        return;
      }
      await startTracking(s.places);
    } else {
      await stopTracking();
    }
    setTracking(on);
    setMsg('');
  };

  const saveHere = async (kind: PlaceKind, radius: number, label: string) => {
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    const place: SavedPlace = {
      id: `${kind}-${Date.now()}`,
      name: name.trim() || label,
      kind,
      lat: pos.coords.latitude,
      lon: pos.coords.longitude,
      radius,
    };
    await update({ ...s, places: [...s.places, place] });
    setName('');
    setMsg(`Saved ${place.name}`);
  };

  const remove = (id: string) => update({ ...s, places: s.places.filter((p) => p.id !== id) });

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.setting}>
        <Text style={styles.settingText}>Tracking</Text>
        <Switch value={tracking} onValueChange={toggleTracking} trackColor={{ true: ORANGE }} />
      </View>
      <View style={styles.setting}>
        <Text style={styles.settingText}>Demo day (no phone needed)</Text>
        <Switch value={s.demo} onValueChange={(demo) => update({ ...s, demo })} trackColor={{ true: ORANGE }} />
      </View>
      <View style={styles.setting}>
        <Text style={styles.settingText}>Show QLD public holidays</Text>
        <Switch value={s.showHolidays} onValueChange={(showHolidays) => update({ ...s, showHolidays })} trackColor={{ true: ORANGE }} />
      </View>
      {msg !== '' && <Text style={styles.msg}>{msg}</Text>}

      <Text style={styles.h2}>Save where I am now</Text>
      <TextInput style={styles.input} placeholder="Name (optional)" value={name} onChangeText={setName} />
      <View style={styles.row}>
        {KINDS.map((k) => (
          <Pressable key={k.kind} style={styles.chip} onPress={() => saveHere(k.kind, k.radius, k.label)}>
            <Text style={styles.chipText}>{k.label}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.h2}>Saved places</Text>
      {s.places.length === 0 && <Text style={styles.muted}>None yet</Text>}
      {s.places.map((p) => (
        <View key={p.id} style={styles.place}>
          <View>
            <Text style={styles.placeName}>{p.name}</Text>
            <Text style={styles.muted}>
              {p.kind} · {p.radius} m
            </Text>
          </View>
          <Pressable onPress={() => remove(p.id)}>
            <Text style={styles.remove}>Remove</Text>
          </Pressable>
        </View>
      ))}
      <Text style={styles.muted}>iPhone watches up to 20 places at once.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 12, backgroundColor: '#fff' },
  setting: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, backgroundColor: GREY, borderRadius: 12 },
  settingText: { fontSize: 17, fontWeight: '600', color: INK },
  msg: { fontSize: 15, color: ORANGE, fontWeight: '600' },
  h2: { fontSize: 20, fontWeight: '800', color: INK, marginTop: 8 },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 12, padding: 12, fontSize: 17 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: { backgroundColor: INK, borderRadius: 16, paddingVertical: 8, paddingHorizontal: 14 },
  chipText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  place: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, backgroundColor: GREY, borderRadius: 12 },
  placeName: { fontSize: 17, fontWeight: '700', color: INK },
  muted: { fontSize: 14, color: MUTED },
  remove: { color: '#B00020', fontWeight: '700', fontSize: 15 },
});
