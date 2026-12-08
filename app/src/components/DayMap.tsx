import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polyline, type Region } from 'react-native-maps';
import { distanceM } from '../engine/geo';
import type { LocationEvent, RouteRow } from '../engine';
import { GREY, hm, INK, MUTED, ORANGE, span } from '../ui/format';

interface Stop {
  row: RouteRow;
  /** Index into the pins list; repeat Home/Shed visits share a pin. */
  pin: number;
}

interface Pin {
  key: string;
  label: string;
  lat: number;
  lon: number;
  isJob: boolean;
}

export interface JumpRequest {
  index: number;
  nonce: number;
}

interface Props {
  route: RouteRow[];
  events: LocationEvent[];
  jump?: JumpRequest;
  onReplayChange?: (active: boolean, index: number) => void;
}

const STOP_DELTA = 0.012;
const PAUSE_MS = 1600;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function regionAround(points: { lat: number; lon: number }[], pad = 1.6): Region {
  const lats = points.map((p) => p.lat);
  const lons = points.map((p) => p.lon);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLon + maxLon) / 2,
    latitudeDelta: Math.max(STOP_DELTA, (maxLat - minLat) * pad),
    longitudeDelta: Math.max(STOP_DELTA, (maxLon - minLon) * pad),
  };
}

/** Flight time scales with distance: ~2.2 s short hop to ~4.6 s for the longest. */
function flightMs(d: number, longest: number): number {
  if (longest <= 0) return 2200;
  return 2200 + (2400 * d) / longest;
}

export function DayMap({ route, events, jump, onReplayChange }: Props) {
  const map = useRef<MapView>(null);
  const [active, setActive] = useState(false);
  const [current, setCurrent] = useState(-1);
  const runId = useRef(0);
  const jumpTo = useRef<number | null>(null);

  // Stops = everything except Transit rows. Repeat visits to a saved place share one pin.
  const { stops, pins } = useMemo(() => {
    const pins: Pin[] = [];
    const stops: Stop[] = [];
    for (const row of route) {
      if (row.role === 'transit') continue;
      const shared = row.role === 'home' || row.role === 'shed' || row.role === 'saved' || row.role === 'wholesaler';
      let pin = shared ? pins.findIndex((p) => p.key === `${row.role}:${row.label}`) : -1;
      if (pin === -1) {
        pins.push({
          key: shared ? `${row.role}:${row.label}` : `job:${row.arrive}`,
          label: row.jobNumber !== undefined ? String(row.jobNumber) : row.label.slice(0, 1),
          lat: row.lat,
          lon: row.lon,
          isJob: row.role === 'job',
        });
        pin = pins.length - 1;
      }
      stops.push({ row, pin });
    }
    return { stops, pins };
  }, [route]);

  // Trip lines between stops, from the pings in between.
  const trips = useMemo(
    () =>
      stops.slice(1).map((s, i) => {
        const from = stops[i].row;
        const between = events
          .filter((e) => e.t > (from.depart ?? from.arrive) && e.t < s.row.arrive)
          .sort((a, b) => a.t - b.t)
          .map((e) => ({ latitude: e.lat, longitude: e.lon }));
        return [{ latitude: from.lat, longitude: from.lon }, ...between, { latitude: s.row.lat, longitude: s.row.lon }];
      }),
    [stops, events],
  );

  const overview = useMemo(
    () => (pins.length ? regionAround(pins) : { latitude: -27.47, longitude: 153.02, latitudeDelta: 0.3, longitudeDelta: 0.3 }),
    [pins],
  );

  useEffect(() => {
    if (!active) map.current?.animateToRegion(overview, 400);
  }, [overview, active]);

  useEffect(() => {
    if (jump && active) jumpTo.current = jump.index;
  }, [jump, active]);

  const stopReplay = () => {
    runId.current++;
    setActive(false);
    setCurrent(-1);
    onReplayChange?.(false, -1);
  };

  const play = async () => {
    if (stops.length === 0) return;
    const id = ++runId.current;
    setActive(true);
    const hops = stops.slice(1).map((s, i) => distanceM(stops[i].row.lat, stops[i].row.lon, s.row.lat, s.row.lon));
    const longest = Math.max(0, ...hops);
    const live = () => runId.current === id;

    const goTo = async (i: number, from?: number) => {
      const s = stops[i].row;
      if (from !== undefined) {
        const a = stops[from].row;
        const t = flightMs(distanceM(a.lat, a.lon, s.lat, s.lon), longest);
        // Zoom out wide enough to frame both stops, then back in on arrival.
        map.current?.animateToRegion(regionAround([a, s]), t / 2);
        await sleep(t / 2);
        if (!live()) return;
        map.current?.animateToRegion({ latitude: s.lat, longitude: s.lon, latitudeDelta: STOP_DELTA, longitudeDelta: STOP_DELTA }, t / 2);
        await sleep(t / 2);
      } else {
        map.current?.animateToRegion({ latitude: s.lat, longitude: s.lon, latitudeDelta: STOP_DELTA, longitudeDelta: STOP_DELTA }, 900);
        await sleep(900);
      }
      if (!live()) return;
      setCurrent(i);
      onReplayChange?.(true, i);
      await sleep(PAUSE_MS);
    };

    let i = 0;
    await goTo(0);
    while (live() && i < stops.length - 1) {
      const next = jumpTo.current ?? i + 1;
      jumpTo.current = null;
      await goTo(Math.min(next, stops.length - 1), i);
      i = Math.min(next, stops.length - 1);
    }
    if (!live()) return;
    // End zoomed out with only the last trip bright.
    map.current?.animateToRegion(overview, 1200);
    setActive(false);
    onReplayChange?.(false, i);
  };

  const label = active && current >= 0 ? stops[current].row : undefined;

  return (
    <View style={styles.card}>
      <MapView ref={map} style={styles.map} initialRegion={overview} mapType="mutedStandard" showsPointsOfInterests={false}>
        {trips.map((coords, i) => {
          // During replay: current trip bright, earlier faded, later hidden.
          const tripEnd = i + 1;
          if (active && tripEnd > current) return null;
          const bright = !active ? i === trips.length - 1 : tripEnd === current;
          return (
            <Polyline
              key={`trip-${i}`}
              coordinates={coords}
              strokeColor={bright ? ORANGE : 'rgba(255,106,0,0.3)'}
              strokeWidth={bright ? 4 : 3}
            />
          );
        })}
        {pins.map((p) => (
          <Marker key={p.key} coordinate={{ latitude: p.lat, longitude: p.lon }} anchor={{ x: 0.5, y: 0.5 }}>
            <View style={[styles.pin, p.isJob ? styles.pinJob : styles.pinPlace]}>
              <Text style={styles.pinText}>{p.label}</Text>
            </View>
          </Marker>
        ))}
      </MapView>

      {label && (
        <View style={styles.label}>
          <Text style={styles.labelTitle}>{label.label}</Text>
          <Text style={styles.labelLine}>
            Arrived {hm(label.arrive)} · {label.depart ? span(label.depart - label.arrive) : 'still there'}
          </Text>
        </View>
      )}

      <View style={styles.controls}>
        {active ? (
          <Pressable style={styles.btn} onPress={stopReplay} accessibilityLabel="Close replay">
            <Text style={styles.btnText}>✕ Close</Text>
          </Pressable>
        ) : (
          <Pressable style={styles.btn} onPress={play} accessibilityLabel="Replay day">
            <Text style={styles.btnText}>▶ Replay day</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, overflow: 'hidden', backgroundColor: GREY },
  map: { height: 300 },
  pin: { minWidth: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff', paddingHorizontal: 4 },
  pinJob: { backgroundColor: ORANGE },
  pinPlace: { backgroundColor: INK },
  pinText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  label: { position: 'absolute', top: 12, left: 12, right: 12, backgroundColor: '#fff', borderRadius: 12, padding: 12 },
  labelTitle: { fontSize: 18, fontWeight: '800', color: INK },
  labelLine: { fontSize: 15, color: MUTED },
  controls: { position: 'absolute', bottom: 12, right: 12 },
  btn: { backgroundColor: INK, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 14 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
