// Web preview map: a drawn stand-in on a pale grey ground.
// On iPhone, MapCard.native.tsx is used instead (real Apple Maps).
import { useMemo } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, G, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { colors } from '../../theme';
import { mapStyles, ReplayButton, ReplayLabel } from './ReplayLabel';
import { MapProps, pinsFor, Trip, useReplay } from './shared';

const W = 340;
const H = 210;
const PAD = 28;

type Props = MapProps & { trips: Trip[]; replay: ReturnType<typeof useReplay> };

export function MapCard({ rows, trips, replay }: Props) {
  const pins = useMemo(() => pinsFor(rows), [rows]);
  const stops = rows.filter((r) => r.kind !== 'transit' && r.lat !== undefined);

  const project = useMemo(() => {
    const pts = [...pins, ...trips.flatMap((t) => t.coords)];
    if (!pts.length) return null;
    const lats = pts.map((p) => p.lat);
    const lons = pts.map((p) => p.lon);
    const minLat = Math.min(...lats), maxLat = Math.max(...lats);
    const minLon = Math.min(...lons), maxLon = Math.max(...lons);
    const k = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
    const spanX = Math.max((maxLon - minLon) * k, 0.002);
    const spanY = Math.max(maxLat - minLat, 0.002);
    const scale = Math.min((W - PAD * 2) / spanX, (H - PAD * 2) / spanY);
    const cx = (minLon + maxLon) / 2;
    const cy = (minLat + maxLat) / 2;
    return (p: { lat: number; lon: number }) => ({
      x: W / 2 + (p.lon - cx) * k * scale,
      y: H / 2 - (p.lat - cy) * scale,
    });
  }, [pins, trips]);

  if (!project || !stops.length) {
    return (
      <View style={[mapStyles.card, mapStyles.empty]}>
        <Text style={mapStyles.emptyText}>No stops yet</Text>
      </View>
    );
  }

  const { step } = replay;
  const current = replay.current(stops);

  return (
    <View style={mapStyles.card}>
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
        <Rect x="0" y="0" width={W} height={H} fill={colors.mapLand} />
        <G stroke="#F7F7F7" strokeWidth={1}>
          {Array.from({ length: 9 }, (_, i) => (
            <Polyline key={`v${i}`} points={`${i * 40 + 10},0 ${i * 40 + 10},${H}`} />
          ))}
          {Array.from({ length: 6 }, (_, i) => (
            <Polyline key={`h${i}`} points={`0,${i * 40 + 10} ${W},${i * 40 + 10}`} />
          ))}
        </G>

        {trips.map((t, i) => {
          let opacity = 0.9;
          if (step !== null) {
            if (i > step) opacity = 0;
            else if (i < step) opacity = 0.22;
          }
          return (
            <Polyline
              key={i}
              points={t.coords.map((c) => { const p = project(c); return `${p.x},${p.y}`; }).join(' ')}
              stroke={colors.orange}
              strokeWidth={4}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              opacity={opacity}
            />
          );
        })}

        {pins.map((p) => {
          const { x, y } = project(p);
          return (
            <G key={p.key}>
              <Circle cx={x} cy={y} r={13} fill={p.named ? colors.black : colors.orange} stroke="#fff" strokeWidth={3} />
              <SvgText
                x={x}
                y={y + 5}
                fontSize="13"
                fontWeight="800"
                fontFamily="Helvetica, Arial, sans-serif"
                textAnchor="middle"
                fill={p.named ? '#fff' : colors.black}
              >
                {p.text}
              </SvgText>
            </G>
          );
        })}
      </Svg>

      {current && <ReplayLabel row={current} />}
      <ReplayButton playing={replay.playing} onPress={replay.playing ? replay.stop : replay.start} disabled={!trips.length} />
    </View>
  );
}
