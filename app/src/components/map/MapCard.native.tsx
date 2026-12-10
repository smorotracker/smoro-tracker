// iPhone map: Esri World Light Gray Base tiles only (no reference overlay), over Apple's map view.
// Resting map: a fitted still snapshot of the whole day (no pan or zoom), with the "Draw, then sweep" line.
// Replay Day (codie's spec, 10 Dec 2026): Play flies stop to stop. Display only: no data changes.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, Text, View } from 'react-native';
import MapView, { LatLng, Marker, Polyline, UrlTile } from 'react-native-maps';
import Svg from 'react-native-svg';
import { distance } from '../../engine/geo';
import { mapStyles, MapCredit, PlaceLabel, ReplayButton, ReplayLabel } from './ReplayLabel';
import { RouteLine } from './RouteLine';
import type { Pt } from './routePath';
import {
  DOT,
  hasDip,
  MapProps,
  pinsFor,
  placeLabels,
  Side,
  stopsFor,
  TILE_URL,
  Trip,
  TRIP_COLOUR,
  TRIP_FADED,
  tripLook,
  useReplay,
} from './shared';

const H = 300;
const EDGE = { top: 70, right: 50, bottom: 50, left: 50 };
const STOP_ALT = 1500; // metres above a stop when zoomed in
const ll = (p: { lat: number; lon: number }): LatLng => ({ latitude: p.lat, longitude: p.lon });

type Props = MapProps & { trips: Trip[]; replay: ReturnType<typeof useReplay> };

export function MapCard({ rows, trips, replay }: Props) {
  const map = useRef<MapView>(null);
  const pins = useMemo(() => pinsFor(rows), [rows]);
  const stops = useMemo(() => stopsFor(rows), [rows]);
  const jobPins = useMemo(() => pins.filter((p) => !p.named), [pins]);
  const placePins = useMemo(() => pins.filter((p) => p.named), [pins]);
  const seed = useMemo(() => jobPins.map((j) => j.key).join('|'), [jobPins]);
  const all = useMemo(() => [...pins.map(ll), ...trips.flatMap((t) => t.coords.map(ll))], [pins, trips]);
  const [screen, setScreen] = useState<Record<string, Pt>>({});
  const [sides, setSides] = useState<Record<string, Side>>({});
  const [size, setSize] = useState({ w: 0, h: H });
  const dipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { state, playing } = replay;

  const fitAll = useCallback(
    (animated: boolean) => {
      if (all.length) map.current?.fitToCoordinates(all, { edgePadding: EDGE, animated });
    },
    [all],
  );

  // Screen x/y of every pin at rest: places the job dots over the route line and picks label sides.
  const project = useCallback(async () => {
    if (!map.current || playing) return;
    const pts = await Promise.all(pins.map((p) => map.current!.pointForCoordinate(ll(p))));
    const byKey: Record<string, Pt> = {};
    pins.forEach((p, i) => (byKey[p.key] = { x: pts[i].x, y: pts[i].y }));
    setScreen(byKey);
    setSides(
      placeLabels(
        placePins.map((p) => ({ key: p.key, x: byKey[p.key].x, y: byKey[p.key].y, text: p.label })),
        pins.map((p) => ({ x: byKey[p.key].x, y: byKey[p.key].y, r: p.named ? DOT / 2 : 17 })),
        size.w || 340,
        H,
      ),
    );
  }, [pins, placePins, playing, size.w]);

  useEffect(() => {
    void project();
  }, [project]);

  // Camera for each replay moment.
  useEffect(() => {
    if (dipTimer.current) clearTimeout(dipTimer.current);
    const m = map.current;
    if (!m) return;
    if (!state) return fitAll(true); // Stop: back to the normal fitted map
    if (state.phase === 'overview') return fitAll(true);
    if (state.phase === 'end') return fitAll(true);
    const at = state.step < 0 ? stops[0] : trips[state.step]?.to;
    if (!at) return;
    const dest = ll({ lat: at.lat!, lon: at.lon! });
    if (state.phase === 'stop') {
      m.animateCamera({ center: dest, altitude: STOP_ALT }, { duration: 600 });
      return;
    }
    // Flying. Mid trips zoom out a bit on the way, then in slowly on arrival. First and last go straight.
    const trip = state.step >= 0 ? trips[state.step] : null;
    if (trip && hasDip(state.step, trips)) {
      const a = trip.from;
      const mid = ll({ lat: (a.lat! + at.lat!) / 2, lon: (a.lon! + at.lon!) / 2 });
      const span = distance({ lat: a.lat!, lon: a.lon! }, { lat: at.lat!, lon: at.lon! });
      const high = Math.max(STOP_ALT * 1.8, span * 1.4);
      m.animateCamera({ center: mid, altitude: high }, { duration: state.flyMs * 0.45 });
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

  if (!stops.length) {
    return (
      <View style={[mapStyles.card, mapStyles.empty]}>
        <Text style={mapStyles.emptyText}>No stops yet</Text>
      </View>
    );
  }

  const current = replay.current(stops);
  const onLayout = (e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  const jobScreen = jobPins.map((j) => screen[j.key]).filter(Boolean);

  return (
    <View style={mapStyles.card} onLayout={onLayout}>
      <MapView
        ref={map}
        style={{ height: H }}
        mapType="mutedStandard"
        userInterfaceStyle="light"
        showsPointsOfInterests={false}
        showsBuildings={false}
        showsTraffic={false}
        scrollEnabled={false}
        zoomEnabled={false}
        pitchEnabled={false}
        rotateEnabled={false}
        toolbarEnabled={false}
        onMapReady={() => {
          fitAll(false);
          setTimeout(() => void project(), 300);
        }}
        onRegionChangeComplete={() => void project()}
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

        {/* Home, Shed, wholesalers, saved places: one pin each, name label on the side that doesn't overlap. */}
        {placePins.map((p) => {
          const side = sides[p.key] ?? 'right';
          return (
            <Marker key={`${p.key}-${side}`} coordinate={ll(p)} anchor={PlaceLabel.anchor(p.label, side)} tracksViewChanges={false}>
              <PlaceLabel text={p.label} side={side} />
            </Marker>
          );
        })}

        {/* While the camera moves, job pins ride on the map. */}
        {playing &&
          jobPins.map((j) => (
            <Marker key={`r-${j.key}`} coordinate={ll(j)} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
              <View style={mapStyles.pinJob}>
                <Text style={mapStyles.pinJobText}>{j.text}</Text>
              </View>
            </Marker>
          ))}
      </MapView>

      {!playing && jobScreen.length >= 2 && size.w > 0 && (
        <Svg width={size.w} height={H} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
          <RouteLine jobs={jobScreen} seed={seed} />
        </Svg>
      )}

      {/* At rest: numbered job pins drawn last, on top of the line. */}
      {!playing &&
        jobPins.map((j) => {
          const pt = screen[j.key];
          if (!pt) return null;
          return (
            <View key={j.key} pointerEvents="none" style={[mapStyles.pinJob, { position: 'absolute', left: pt.x - 17, top: pt.y - 17 }]}>
              <Text style={mapStyles.pinJobText}>{j.text}</Text>
            </View>
          );
        })}

      {current && <ReplayLabel row={current} />}
      <ReplayButton playing={playing} onPress={playing ? replay.stop : replay.start} disabled={!stops.length} />
      <MapCredit />
    </View>
  );
}
