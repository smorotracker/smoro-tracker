// Full-screen Workday map on iPhone (codie, 13 Dec 2026): Esri World Light Gray Base tiles over Apple's map view.
// The map sits behind the Workday sheet. Pan and pinch freely. Stops show as dots; names pop up
// when you zoom in. Hold on the map to drop a pin. Replay Day flies stop to stop as before.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { LatLng, Marker, Polyline, Region, UrlTile } from 'react-native-maps';
import Svg from 'react-native-svg';
import { Feather } from '@expo/vector-icons';
import { distance } from '../../engine/geo';
import { colors } from '../../theme';
import { MapCredit, ReplayButton, ReplayLabel } from './ReplayLabel';
import { RouteLine } from './RouteLine';
import type { Pt } from './routePath';
import { hasDip, stopsFor, TILE_URL, TRIP_COLOUR, TRIP_FADED, tripLook } from './shared';
import { LABELS_UNDER_KM, mapBtn, mapPins, pinColour, WorkdayMapProps } from './workdayShared';

const LABEL_BOX = 150; // the dot sits in the middle of a 300 pt wide box, the name on its right
const STOP_ALT = 1500; // metres above a stop when zoomed in
const ll = (p: { lat: number; lon: number }): LatLng => ({ latitude: p.lat, longitude: p.lon });

export function WorkdayMap({ rows, places, trips, replay, topInset, bottomInset, pin, focus, onHold, onTouch }: WorkdayMapProps) {
  const map = useRef<MapView>(null);
  const pins = useMemo(() => mapPins(rows, places), [rows, places]);
  const stops = useMemo(() => stopsFor(rows), [rows]);
  const jobPins = useMemo(() => pins.filter((p) => !p.named), [pins]);
  const seed = useMemo(() => jobPins.map((j) => j.key).join('|'), [jobPins]);
  const all = useMemo(() => [...pins.map(ll), ...trips.flatMap((t) => t.coords.map(ll))], [pins, trips]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [screen, setScreen] = useState<Record<string, Pt>>({});
  const [moving, setMoving] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [moved, setMoved] = useState(false); // the person moved the map themselves
  const dipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { state, playing } = replay;

  const edge = useMemo(() => ({ top: topInset + 70, right: 50, bottom: bottomInset + 40, left: 50 }), [topInset, bottomInset]);
  const fitAll = useCallback(
    (animated: boolean) => {
      if (all.length) map.current?.fitToCoordinates(all, { edgePadding: edge, animated });
    },
    [all, edge],
  );

  // Screen x/y of each job, for the "Draw, then sweep" line drawn over the map.
  const project = useCallback(async () => {
    if (!map.current || playing) return;
    const pts = await Promise.all(jobPins.map((p) => map.current!.pointForCoordinate(ll(p))));
    const byKey: Record<string, Pt> = {};
    jobPins.forEach((p, i) => (byKey[p.key] = { x: pts[i].x, y: pts[i].y }));
    setScreen(byKey);
  }, [jobPins, playing]);

  useEffect(() => {
    void project();
  }, [project]);

  // The sheet moved: keep the whole day in the part you can see (unless you moved the map yourself).
  useEffect(() => {
    if (!moved && !playing) fitAll(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bottomInset]);

  // Camera for each replay moment (same as the day map card).
  useEffect(() => {
    if (dipTimer.current) clearTimeout(dipTimer.current);
    const m = map.current;
    if (!m) return;
    if (!state || state.phase === 'overview' || state.phase === 'end') return fitAll(true);
    setMoved(false);
    const at = state.step < 0 ? stops[0] : trips[state.step]?.to;
    if (!at) return;
    const dest = ll({ lat: at.lat!, lon: at.lon! });
    if (state.phase === 'stop') {
      m.animateCamera({ center: dest, altitude: STOP_ALT }, { duration: 600 });
      return;
    }
    const trip = state.step >= 0 ? trips[state.step] : null;
    if (trip && hasDip(state.step, trips)) {
      const a = trip.from;
      const mid = ll({ lat: (a.lat! + at.lat!) / 2, lon: (a.lon! + at.lon!) / 2 });
      const span = distance({ lat: a.lat!, lon: a.lon! }, { lat: at.lat!, lon: at.lon! });
      m.animateCamera({ center: mid, altitude: Math.max(STOP_ALT * 1.8, span * 1.4) }, { duration: state.flyMs * 0.45 });
      dipTimer.current = setTimeout(
        () => map.current?.animateCamera({ center: dest, altitude: STOP_ALT }, { duration: state.flyMs * 0.55 }),
        state.flyMs * 0.45,
      );
    } else {
      m.animateCamera({ center: dest, altitude: STOP_ALT }, { duration: state.flyMs });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  useEffect(() => () => void (dipTimer.current && clearTimeout(dipTimer.current)), []);

  // Glide to a place (tapped in a list or on the map): about 1.3 km tall, centred in the part of
  // the map the sheet doesn't cover.
  const glideTo = useCallback(
    (p: { lat: number; lon: number }) => {
      const h = size.h || 700;
      const dLat = 0.012;
      const yv = (topInset + 70 + h - bottomInset) / 2;
      setMoved(true);
      map.current?.animateToRegion(
        { latitude: p.lat - ((h / 2 - yv) / h) * dLat, longitude: p.lon, latitudeDelta: dLat, longitudeDelta: dLat * ((size.w || 390) / h) },
        700,
      );
    },
    [size, topInset, bottomInset],
  );
  useEffect(() => {
    if (focus) glideTo(focus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.n]);

  const onRegion = (r: Region) => {
    setMoving(false);
    // km across the screen
    setZoomed(r.longitudeDelta * 111.32 * Math.cos((r.latitude * Math.PI) / 180) < LABELS_UNDER_KM);
    void project();
  };

  const jobScreen = jobPins.map((j) => screen[j.key]).filter(Boolean);
  const current = replay.current(stops);

  return (
    <View style={StyleSheet.absoluteFill} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <MapView
        ref={map}
        style={StyleSheet.absoluteFill}
        mapType="mutedStandard"
        userInterfaceStyle="light"
        showsPointsOfInterests={false}
        showsBuildings={false}
        showsTraffic={false}
        showsUserLocation
        pitchEnabled={false}
        rotateEnabled={false}
        toolbarEnabled={false}
        onMapReady={() => {
          fitAll(false);
          setTimeout(() => void project(), 300);
        }}
        onPanDrag={() => {
          if (!moving) setMoving(true);
          if (!moved) setMoved(true);
          onTouch();
        }}
        onRegionChange={() => !moving && setMoving(true)}
        onRegionChangeComplete={onRegion}
        onLongPress={(e) => onHold({ lat: e.nativeEvent.coordinate.latitude, lon: e.nativeEvent.coordinate.longitude })}
      >
        <UrlTile urlTemplate={TILE_URL} shouldReplaceMapContent maximumZ={19} tileSize={256} />

        {playing &&
          trips.map((t, i) => {
            const look = tripLook(i, state);
            if (look === 'hidden') return null;
            return (
              <Polyline
                key={i}
                coordinates={t.coords.map(ll)}
                strokeColor={look === 'strong' ? TRIP_COLOUR : TRIP_FADED}
                strokeWidth={look === 'strong' ? 5 : 4}
                lineCap="round"
                lineJoin="round"
                zIndex={look === 'strong' ? 2 : 1}
              />
            );
          })}

        {/* Every stop is a dot. Zoomed in, its name shows beside it. */}
        {pins.map((p) => (
          <Marker key={`${p.key}-${zoomed ? 'z' : 'd'}`} coordinate={ll(p)} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false} zIndex={p.named ? 1 : 2} onPress={() => glideTo(p)}>
            <View style={zoomed ? s.dotWrap : undefined}>
              <View style={p.named ? s.placeDot : s.jobDot} />
              {zoomed && (
                <Text style={s.label} numberOfLines={1}>
                  {p.label}
                </Text>
              )}
            </View>
          </Marker>
        ))}

        {pin && <Marker coordinate={ll(pin)} pinColor={pinColour} />}
      </MapView>

      {!playing && !moving && jobScreen.length >= 2 && size.w > 0 && (
        <Svg width={size.w} height={size.h} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
          <RouteLine jobs={jobScreen} seed={seed} />
        </Svg>
      )}

      <View style={[mapBtn.column, { top: topInset + 12 }]}>
        {moved && (
          <Pressable
            style={mapBtn.btn}
            onPress={() => {
              setMoved(false);
              fitAll(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Show the whole day"
          >
            <Feather name="maximize" size={18} color={colors.route} />
          </Pressable>
        )}
      </View>

      {stops.length >= 2 && (
        <View style={{ position: 'absolute', right: 0, top: topInset }} pointerEvents="box-none">
          <ReplayButton playing={playing} onPress={playing ? replay.stop : replay.start} disabled={!stops.length} />
        </View>
      )}
      {current && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: bottomInset, height: 0 }} pointerEvents="none">
          <ReplayLabel row={current} />
        </View>
      )}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: bottomInset, height: 0 }} pointerEvents="none">
        <MapCredit />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  // The dot sits in the middle of a fixed box so the label never moves it off the place.
  dotWrap: { width: 2 * LABEL_BOX, height: 22, alignItems: 'center', justifyContent: 'center' },
  jobDot: { width: 16, height: 16, borderRadius: 8, backgroundColor: colors.route, borderWidth: 3, borderColor: '#fff' },
  placeDot: { width: 14, height: 14, borderRadius: 7, backgroundColor: '#fff', borderWidth: 2, borderColor: '#C8CED4' },
  label: {
    position: 'absolute',
    left: LABEL_BOX + 13,
    top: 2,
    color: colors.route,
    fontWeight: '700',
    fontSize: 14,
    textShadowColor: '#fff',
    textShadowRadius: 3,
    textShadowOffset: { width: 0, height: 0 },
    maxWidth: LABEL_BOX - 16,
  },
});
