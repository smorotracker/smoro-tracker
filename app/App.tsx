import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { decideDay, localDate, type DayResult } from './src/engine';
import { requestPermissions, startTracking } from './src/location/tracking';
import { loadEvents, loadSettings } from './src/storage/events';

const ORANGE = '#FF6A00';

function hm(t: number | null): string {
  if (t === null) return '--:--';
  return new Date(t + 10 * 3600000).toISOString().slice(11, 16);
}

function hours(min: number): string {
  return (min / 60).toFixed(2);
}

const STATUS_TEXT: Record<DayResult['status'], string> = {
  noWork: 'Not at work yet',
  open: 'On the clock',
  askEarlyFinish: 'Home early. Finishing early?',
  closed: 'Day done',
  dayOff: 'Day off',
};

// First screen only: today's numbers, big and short. Map, replay and history come next.
export default function App() {
  const [day, setDay] = useState<DayResult | null>(null);
  const [tracking, setTracking] = useState(false);

  const refresh = useCallback(async () => {
    const now = Date.now();
    const date = localDate(now);
    const [events, settings] = await Promise.all([loadEvents(date), loadSettings()]);
    setDay(decideDay(date, events, settings, { now }));
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const turnOn = async () => {
    if (!(await requestPermissions())) return;
    const settings = await loadSettings();
    await startTracking(settings.places);
    setTracking(true);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.brand}>Smoro</Text>
      {day && (
        <View style={styles.card}>
          <Text style={styles.status}>{STATUS_TEXT[day.status]}</Text>
          <Text style={styles.big}>
            {hm(day.start.final)} – {hm(day.finish.final)}
          </Text>
          <Text style={styles.line}>Paid: {hours(day.paidMinutes)} h</Text>
          {day.overtimeMinutes > 0 && <Text style={styles.line}>Overtime: {hours(day.overtimeMinutes)} h</Text>}
          {day.needsVerifying && <Text style={styles.warn}>Finish needs verifying</Text>}
        </View>
      )}
      {!tracking && (
        <Pressable style={styles.button} onPress={turnOn}>
          <Text style={styles.buttonText}>Turn on tracking</Text>
        </Pressable>
      )}
      <Pressable onPress={refresh}>
        <Text style={styles.link}>Refresh</Text>
      </Pressable>
      <StatusBar style="dark" />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: '#fff', padding: 24, paddingTop: 80, gap: 20 },
  brand: { fontSize: 34, fontWeight: '800', color: ORANGE },
  card: { backgroundColor: '#F4F4F4', borderRadius: 16, padding: 20, gap: 8 },
  status: { fontSize: 18, fontWeight: '600' },
  big: { fontSize: 40, fontWeight: '800' },
  line: { fontSize: 18 },
  warn: { fontSize: 16, color: '#B00020', fontWeight: '600' },
  button: { backgroundColor: ORANGE, borderRadius: 14, padding: 18, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  link: { fontSize: 16, color: '#555', textAlign: 'center' },
});
