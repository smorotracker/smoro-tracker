// iPhone map: real Apple Maps (no key or paid account needed inside an iOS app).
// "mutedStandard" is Apple's pale, low-colour style: closest to the "Map 6" pick.
import { useEffect, useMemo, useRef } from 'react';
import { Text, View } from 'react-native';
import MapView, { LatLng, Marker, Polyline } from 'react-native-maps';
import { colors } from '../../theme';
import { mapStyles, ReplayButton, ReplayLabel } from './ReplayLabel';
import { MapProps, pinsFor, Trip, useReplay } from './shared';

const H = 240;
const EDGE = { top: 50, right: 50, bottom: 50, left: 50 };
const ll = (p: { lat: number; lon: number }): LatLng => ({ latitude: p.lat, longitude: p.lon });

type Props = MapProps & { trips: Trip[]; replay: ReturnType<typeof useReplay> };

export function MapCard({ rows, trips, replay }: Props) {
  const map = useRef<MapView>(null);
  const pins = useMemo(() => pinsFor(rows), [rows]);
  const stops = rows.filter((r) => r.kind !== 'transit' && r.lat !== undefined);
  const all = useMemo(() => [...pins.map(ll), ...trips.flatMap((t) => t.coords.map(ll))], [pins, trips]);

  const fitAll = (animated: boolean) => {
    if (all.length) map.current?.fitToCoordinates(all, { edgePadding: EDGE, animated });
  };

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

  return (
    <View style={mapStyles.card}>
      <MapView
        ref={map}
        style={{ height: H }}
        mapType="mutedStandard"
        showsPointsOfInterests={false}
        showsBuildings={false}
        showsTraffic={false}
        pitchEnabled={false}
        rotateEnabled={false}
        toolbarEnabled={false}
        onMapReady={() => fitAll(false)}
      >
        {trips.map((t, i) => {
          let color = colors.orange;
          if (step !== null) {
            if (i > step) return null;
            if (i < step) color = 'rgba(255,106,19,0.25)';
          }
          return <Polyline key={i} coordinates={t.coords.map(ll)} strokeColor={color} strokeWidth={4} lineCap="round" lineJoin="round" />;
        })}
        {pins.map((p) => (
          <Marker key={p.key} coordinate={ll(p)} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                backgroundColor: p.named ? colors.black : colors.orange,
                borderWidth: 3,
                borderColor: '#fff',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: p.named ? '#fff' : colors.black, fontWeight: '800', fontSize: 12 }}>{p.text}</Text>
            </View>
          </Marker>
        ))}
      </MapView>

      {current && <ReplayLabel row={current} />}
      <ReplayButton playing={playing} onPress={playing ? replay.stop : replay.start} disabled={!trips.length} />
    </View>
  );
}
