// Web preview map: a drawn stand-in (rough Gold Coast basemap) because the preview can't load map tiles.
// On iPhone, MapCard.native.tsx is used instead (Esri World Light Gray Base tiles).
// Resting map: fitted still snapshot of the whole day with the "Draw, then sweep" line.
// Replay Day (codie's spec, 10 Dec 2026): Play flies stop to stop. Display only: no data changes.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, G, Polyline, Text as SvgText } from 'react-native-svg';
import { colors } from '../../theme';
import { mapStyles, ReplayButton, ReplayLabel } from './ReplayLabel';
import { Cam, GoldCoastLayer, M_PER_DEG, MAP_FONT as FONT } from './GoldCoastLayer';
import { RouteLine } from './RouteLine';
import {
  DOT,
  hasDip,
  LABEL_FONT,
  labelBox,
  labelWidth,
  MapProps,
  pinsFor,
  placeLabels,
  ReplayState,
  stopsFor,
  Trip,
  TRIP_COLOUR,
  TRIP_FADED,
  tripLook,
  useReplay,
} from './shared';

const W = 340;
const H = 260;
const PAD = 30;
const PAD_TOP = 64; // room for the Play button
const STOP_METRES = 1500; // width of the view when zoomed in on a stop

export type Move = { to: Cam; ms: number; dip: number };

export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Moves the camera smoothly. dip > 0 zooms out (in log scale) mid-flight. */
export function useCamera(move: Move, key?: string) {
  const [cam, setCam] = useState<Cam>(move.to);
  const camRef = useRef(cam);
  camRef.current = cam;
  const moveRef = useRef(move);
  moveRef.current = move;
  // Instant moves (dragging the map) apply straight away.
  useEffect(() => {
    if (move.ms <= 0) setCam(move.to);
  }, [move]);
  // Animated moves restart only when `key` changes (e.g. the next replay step). A new layout or a
  // fresh copy of the day mid-flight just updates the target, so the flight never starts over and stalls.
  useEffect(() => {
    if (moveRef.current.ms <= 0) return;
    const from = camRef.current;
    const { ms, dip } = moveRef.current;
    let raf = 0;
    const t0 = Date.now();
    const tick = () => {
      const to = moveRef.current.to;
      const t = Math.min(1, (Date.now() - t0) / ms);
      const e = ease(t);
      const logS = Math.log(from.s) + (Math.log(to.s) - Math.log(from.s)) * e - dip * Math.sin(Math.PI * t);
      setCam({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, s: Math.exp(logS) });
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key ?? move]);
  return cam;
}

type Props = MapProps & { trips: Trip[]; replay: ReturnType<typeof useReplay> };

export function MapCard({ rows, trips, replay }: Props) {
  const pins = useMemo(() => pinsFor(rows), [rows]);
  const stops = useMemo(() => stopsFor(rows), [rows]);
  const jobPins = useMemo(() => pins.filter((p) => !p.named), [pins]);
  const placePins = useMemo(() => pins.filter((p) => p.named), [pins]);
  const seed = useMemo(() => jobPins.map((j) => j.key).join('|'), [jobPins]);

  // World frame and the fitted "whole day" camera.
  const world = useMemo(() => {
    const pts = [...pins, ...trips.flatMap((t) => t.coords)];
    if (!pts.length) return null;
    const lats = pts.map((p) => p.lat);
    const lons = pts.map((p) => p.lon);
    const minLat = Math.min(...lats), maxLat = Math.max(...lats);
    const minLon = Math.min(...lons), maxLon = Math.max(...lons);
    const k = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
    const spanX = Math.max((maxLon - minLon) * k, 0.002);
    const spanY = Math.max(maxLat - minLat, 0.002);
    const fitS = Math.min((W - PAD * 2) / spanX, (H - PAD - PAD_TOP) / spanY);
    // Centre the day in the space below the Play button.
    const fit: Cam = {
      x: ((minLon + maxLon) / 2) * k,
      y: -(minLat + maxLat) / 2 - ((PAD_TOP - PAD) / 2) / fitS,
      s: fitS,
    };
    const stopS = Math.max(fit.s * 1.6, W / (STOP_METRES / M_PER_DEG));
    const at = (p: { lat: number; lon: number }): Cam => ({ x: p.lon * k, y: -p.lat, s: stopS });
    return { k, fit, stopS, at };
  }, [pins, trips]);

  const move = useMemo<Move>(() => cameraFor(replay.state, world, stops, trips), [replay.state, world, stops, trips]);
  const cam = useCamera(move);

  const project = (p: { lat: number; lon: number }, c: Cam = cam) => ({
    x: W / 2 + (p.lon * (world?.k ?? 1) - c.x) * c.s,
    y: H / 2 + (-p.lat - c.y) * c.s,
  });

  // Label sides are picked once, on the fitted whole-day map, and kept during replay.
  const sides = useMemo(() => {
    if (!world) return {};
    const at = (p: { lat: number; lon: number }) => ({
      x: W / 2 + (p.lon * world.k - world.fit.x) * world.fit.s,
      y: H / 2 + (-p.lat - world.fit.y) * world.fit.s,
    });
    return placeLabels(
      placePins.map((p) => ({ key: p.key, ...at(p), text: p.label })),
      pins.map((p) => ({ ...at(p), r: p.named ? DOT / 2 : 15 })),
      W,
      H,
    );
  }, [world, pins, placePins]);

  if (!world || !stops.length) {
    return (
      <View style={[mapStyles.card, mapStyles.empty]}>
        <Text style={mapStyles.emptyText}>No stops yet</Text>
      </View>
    );
  }

  const { state, playing } = replay;
  const current = replay.current(stops);
  const jobPts = jobPins.map((j) => project(j));
  // Suburb names: skip any that would sit on a pin or a place label.
  const busy = [
    ...jobPts.map((p) => ({ x: p.x - 16, y: p.y - 16, w: 32, h: 32 })),
    ...placePins.map((p) => {
      const q = project(p);
      return labelBox(q.x, q.y, labelWidth(p.label), sides[p.key] ?? 'right');
    }),
    ...placePins.map((p) => {
      const q = project(p);
      return { x: q.x - 10, y: q.y - 10, w: 20, h: 20 };
    }),
  ];
  return (
    <View style={mapStyles.card}>
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
        <GoldCoastLayer cam={cam} k={world.k} W={W} H={H} busy={busy} />

        {playing &&
          trips.map((t, i) => {
            const look = tripLook(i, state);
            if (look === 'hidden') return null;
            return (
              <Polyline
                key={i}
                points={t.coords.map((c) => {
                  const p = project(c);
                  return `${p.x},${p.y}`;
                }).join(' ')}
                stroke={look === 'strong' ? TRIP_COLOUR : TRIP_FADED}
                strokeWidth={look === 'strong' ? 5 : 4}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            );
          })}

        {!playing && <RouteLine jobs={jobPts} seed={seed} />}

        {/* Home, Shed, wholesalers, saved places: white dot + name, on the side that doesn't overlap. */}
        {placePins.map((p) => {
          const { x, y } = project(p);
          const side = sides[p.key] ?? 'right';
          const b = labelBox(x, y, labelWidth(p.label), side);
          const anchor = side === 'right' ? 'start' : side === 'left' ? 'end' : 'middle';
          const tx = side === 'right' ? b.x : side === 'left' ? b.x + b.w : b.x + b.w / 2;
          return (
            <G key={p.key}>
              <Circle cx={x} cy={y} r={DOT / 2 - 1} fill="#fff" stroke="#D0D4D8" strokeWidth={2} />
              <SvgText
                x={tx}
                y={b.y + b.h / 2 + 5}
                fontSize={LABEL_FONT}
                fontWeight="600"
                fontFamily={FONT}
                textAnchor={anchor}
                fill={colors.route}
              >
                {p.label}
              </SvgText>
            </G>
          );
        })}

        {/* Jobs: numbered pins only. Drawn last, on top of the lines. */}
        {jobPins.map((j, i) => {
          const { x, y } = jobPts[i];
          return (
            <G key={j.key}>
              <Circle cx={x} cy={y} r={15} fill={colors.orange} />
              <SvgText x={x} y={y + 5} fontSize="15" fontWeight="800" fontFamily={FONT} textAnchor="middle" fill="#0A0F15">
                {j.text}
              </SvgText>
            </G>
          );
        })}
      </Svg>

      {current && <ReplayLabel row={current} />}
      <ReplayButton playing={playing} onPress={playing ? replay.stop : replay.start} disabled={!stops.length} />
    </View>
  );
}

/** Where the camera goes for each replay moment. */
export function cameraFor(
  s: ReplayState | null,
  world: { fit: Cam; stopS: number; k: number; at: (p: { lat: number; lon: number }) => Cam } | null,
  stops: { lat?: number; lon?: number }[],
  trips: Trip[],
): Move {
  const none: Cam = { x: 0, y: 0, s: 1 };
  if (!world) return { to: none, ms: 0, dip: 0 };
  if (!s) return { to: world.fit, ms: 0, dip: 0 }; // Stop: straight back to the fitted map
  if (s.phase === 'overview') return { to: world.fit, ms: 500, dip: 0 };
  if (s.phase === 'end') return { to: world.fit, ms: s.flyMs, dip: 0 };
  const at = s.step < 0 ? stops[0] : trips[s.step]?.to;
  if (!at || at.lat === undefined || at.lon === undefined) return { to: world.fit, ms: 0, dip: 0 };
  const to = world.at({ lat: at.lat, lon: at.lon });
  if (s.phase === 'stop') return { to, ms: 600, dip: 0 };
  let dip = 0;
  if (hasDip(s.step, trips)) {
    // Zoom out a bit: at least 1.8x, more if needed to see both ends of the hop.
    const a = trips[s.step].from;
    const dist = Math.hypot((at.lon - a.lon!) * world.k, at.lat - a.lat!);
    const want = Math.min(world.stopS / 1.8, dist > 0 ? (0.7 * W) / dist : Infinity);
    dip = Math.max(0, Math.log(world.stopS) - Math.log(want));
  }
  return { to, ms: s.flyMs, dip };
}
