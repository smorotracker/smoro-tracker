// iPhone map: real Apple Maps (no key or paid account needed inside an iOS app).
// "mutedStandard" in light mode is Apple's pale, low-colour style: closest to the "Map 6" pick.
// Idle: the "Draw, then sweep" route line through the job dots (SVG drawn over the map).
// Replay: the real driving trips, current bright, earlier faded, later hidden.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, Text, View } from 'react-native';
import MapView, { LatLng, Marker, Polyline } from 'react-native-maps';
import Svg from 'react-native-svg';
import { colors } from '../../theme';
import { mapStyles, ReplayButton, ReplayLabel } from './ReplayLabel';
import { RouteLine } from './RouteLine';
import type { Pt } from './routePath';
import { jobsFor, MapProps, pinsFor, Trip, useReplay } from './shared';

const H = 300;
const EDGE = { top: 70, right: 50, bottom: 50, left: 50 };
const ll = (p: { lat: number; lon: number }): LatLng => ({ latitude: p.lat, longitude: p.lon });

type Props = MapProps & { trips: Trip[]; replay: ReturnType<typeof useReplay> };

export function MapCard({ rows, trips, replay }: Props) {
  const map = useRef<MapView>(null);
  const pins = useMemo(() => pinsFor(rows), [rows]);
  const jobs = useMemo(() => jobsFor(rows), [rows]);
  const seed = useMemo(() => jobs.map((j) => j.id).join('|'), [jobs]);
  const stops = rows.filter((r) => r.kind !== 'transit' && r.lat !== undefined);
  const all = useMemo(() => [...pins.map(ll), ...trips.flatMap((t) => t.coords.map(ll))], [pins, trips]);
  const [screenJobs, setScreenJobs] = useState<Pt[]>([]);
  const [size, setSize] = useState({ w: 0, h: H });

  const fitAll = (animated: boolean) => {
    if (all.length) map.current?.fitToCoordinates(all, { edgePadding: EDGE, animated });
  };

  // Turn each job's lat/lng into screen x/y with the map's projection; rebuild on zoom or pan.
  const project = useCallback(async () => {
    if (!map.current || jobs.length < 2) return setScreenJobs([]);
    const pts = await Promise.all(jobs.map((j) => map.current!.pointForCoordinate(ll({ lat: j.lat!, lon: j.lon! }))));
    setScreenJobs(pts.map((p) => ({ x: p.x, y: p.y })));
  }, [jobs]);

  useEffect(() => {
    void project();
  }, [project]);

  // Camera moves during the replay: zoom out to frame the trip, then in on arrival.
  const { step, arrived, playing } = replay;
  useEffect(() => {
    if (step === null) {
      fitAll(true);
      return;
    }
    if (step < 0) {
      const first = stops[0];
      if (first) map.current?.animateCamera({ center: ll({ lat: first.lat!, lon: first.lon! }), altitude: 1500 }, { duration: 1200 });
      return;
    }
    const trip = trips[step];
    if (!trip) return;
    if (!arrived) {
      map.current?.fitToCoordinates(trip.coords.map(ll), { edgePadding: EDGE, animated: true });
    } else if (step === trips.length - 1) {
      // End: zoomed out, only the last trip bright.
      setTimeout(() => fitAll(true), 1500);
    } else {
      map.current?.animateCamera({ center: ll(trip.coords[trip.coords.length - 1]), altitude: 1500 }, { duration: 900 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, arrived]);

  if (!stops.length) {
    return (
      <View style={[mapStyles.card, mapStyles.empty]}>
        <Text style={mapStyles.emptyText}>No stops yet</Text>
      </View>
    );
  }

  const current = replay.current(stops);
  const onLayout = (e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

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
        pitchEnabled={false}
        rotateEnabled={false}
        toolbarEnabled={false}
        onMapReady={() => {
          fitAll(false);
          setTimeout(() => void project(), 300);
        }}
        onRegionChange={() => void project()}
        onRegionChangeComplete={() => void project()}
      >
        {playing &&
          trips.map((t, i) => {
            if (step !== null && i > step) return null;
            const faded = step !== null && i < step;
            return (
              <Polyline
                key={i}
                coordinates={t.coords.map(ll)}
                strokeColor={faded ? 'rgba(62,84,104,0.3)' : colors.route}
                strokeWidth={4}
                lineCap="round"
                lineJoin="round"
              />
            );
          })}
        {pins
          .filter((p) => p.named)
          .map((p) => (
            <Marker key={p.key} coordinate={ll(p)} anchor={{ x: 0.1, y: 0.5 }} tracksViewChanges={false}>
              <View style={mapStyles.pinPlace}>
                <View style={mapStyles.pinDot} />
                <Text style={mapStyles.pinLabel}>{p.label}</Text>
              </View>
            </Marker>
          ))}
        {/* During replay the map moves, so job dots ride on the map as markers. */}
        {playing &&
          jobs.map((j) => (
            <Marker key={`r-${j.id}`} coordinate={ll({ lat: j.lat!, lon: j.lon! })} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
              <View style={mapStyles.pinJob}>
                <Text style={mapStyles.pinJobText}>{j.pin}</Text>
              </View>
            </Marker>
          ))}
      </MapView>

      {!playing && screenJobs.length >= 2 && size.w > 0 && (
        <Svg width={size.w} height={H} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
          <RouteLine jobs={screenJobs} seed={seed} />
        </Svg>
      )}

      {/* Job dots drawn last, on top of the line. */}
      {jobs.map((j, i) => {
        const pt = screenJobs[i];
        if (!pt || playing) return null;
        return (
          <View key={j.id} pointerEvents="none" style={[mapStyles.pinJob, { position: 'absolute', left: pt.x - 17, top: pt.y - 17 }]}>
            <Text style={mapStyles.pinJobText}>{j.pin}</Text>
          </View>
        );
      })}

      {current && <ReplayLabel row={current} />}
      <ReplayButton playing={playing} onPress={playing ? replay.stop : replay.start} disabled={!trips.length} />
    </View>
  );
}
