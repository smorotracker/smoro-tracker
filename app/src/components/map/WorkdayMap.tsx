// Full-screen Workday map, web preview version (codie, 13 Dec 2026).
// The map sits behind the Workday sheet. Drag to move, pinch / scroll / +− to zoom.
// Stops show as dots; names pop up when you zoom in. Hold on the map to drop a pin.
// On iPhone, WorkdayMap.native.tsx is used instead (real Esri tiles).
import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path, Polyline, Text as SvgText } from 'react-native-svg';
import { Feather } from '@expo/vector-icons';
import { colors } from '../../theme';
import { Cam, GoldCoastLayer, M_PER_DEG, MAP_FONT, projector, unproject, viewKm } from './GoldCoastLayer';
import { cameraFor, Move, useCamera } from './MapCard';
import { ReplayButton, ReplayLabel } from './ReplayLabel';
import { RouteLine } from './RouteLine';
import { DOT, LABEL_FONT, labelBox, labelWidth, placeLabels, stopsFor, TRIP_COLOUR, TRIP_FADED, tripLook } from './shared';
import { LABELS_UNDER_KM, mapBtn, mapPins, pinColour, WorkdayMapProps } from './workdayShared';

const STOP_METRES = 1500;
const MIN_S = 200; // most zoomed out
const MAX_S = 400000; // most zoomed in
const HOLD_MS = 550;

export function WorkdayMap({ rows, places, trips, replay, topInset, bottomInset, pin, focus, onHold, onTouch }: WorkdayMapProps) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const W = size.w || 390;
  const H = size.h || 700;
  const pins = useMemo(() => mapPins(rows, places), [rows, places]);
  const stops = useMemo(() => stopsFor(rows), [rows]);
  const jobPins = useMemo(() => pins.filter((p) => !p.named), [pins]);
  const placePins = useMemo(() => pins.filter((p) => p.named), [pins]);
  const seed = useMemo(() => jobPins.map((j) => j.key).join('|'), [jobPins]);

  // The whole day, fitted into the part of the screen the sheet doesn't cover.
  const world = useMemo(() => {
    const pts = [...pins, ...trips.flatMap((t) => t.coords)];
    const lats = pts.length ? pts.map((p) => p.lat) : [-28.0];
    const lons = pts.length ? pts.map((p) => p.lon) : [153.4];
    const minLat = Math.min(...lats), maxLat = Math.max(...lats);
    const minLon = Math.min(...lons), maxLon = Math.max(...lons);
    const k = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
    const spanX = Math.max((maxLon - minLon) * k, 0.01);
    const spanY = Math.max(maxLat - minLat, 0.01);
    const top = topInset + 70; // clear of the Play button
    const seeH = Math.max(120, H - bottomInset - top - 40);
    const s = Math.min((W - 120) / spanX, seeH / spanY);
    const centreY = -(minLat + maxLat) / 2;
    // Screen centre of the uncovered part is (topInset + H - bottomInset) / 2.
    const fit: Cam = { x: ((minLon + maxLon) / 2) * k, y: centreY - ((top + H - bottomInset) / 2 - H / 2) / s, s };
    const stopS = Math.max(fit.s * 1.6, W / (STOP_METRES / M_PER_DEG));
    const at = (p: { lat: number; lon: number }): Cam => ({ x: p.lon * k, y: -p.lat + (bottomInset / 2) / stopS, s: stopS });
    return { k, fit, stopS, at };
  }, [pins, trips, W, H, topInset, bottomInset]);

  const [userCam, setUserCam] = useState<Cam | null>(null);
  const [glide, setGlide] = useState(0); // >0: the last move was a glide to a tapped place
  const dragTo = (c: Cam) => {
    setGlide(0);
    setUserCam(c);
  };
  const { state, playing } = replay;
  useEffect(() => {
    if (playing) setUserCam(null);
  }, [playing]);
  const move = useMemo<Move>(() => {
    if (playing || state) return cameraFor(state, world, stops, trips);
    if (userCam) return { to: userCam, ms: glide ? 700 : 0, dip: 0 };
    return { to: world.fit, ms: 350, dip: 0 };
  }, [playing, state, userCam, glide, world, stops, trips]);
  const camKey = state
    ? `replay:${state.phase}:${state.step}`
    : userCam
      ? glide
        ? `glide:${glide}`
        : 'user'
      : `fit:${Math.round(world.fit.x * 1e4)}:${Math.round(world.fit.y * 1e4)}:${Math.round(world.fit.s)}`;
  const cam = useCamera(move, camKey);
  const camRef = useRef(cam);
  camRef.current = cam;

  // Glide to a place: centred in the part of the map the sheet doesn't cover, zoomed in close.
  const glideTo = (p: { lat: number; lon: number }, n: number) => {
    const s = Math.max(camRef.current.s, world.stopS);
    const yv = (topInset + 70 + H - bottomInset) / 2;
    setGlide(n);
    setUserCam({ s, x: p.lon * world.k, y: -p.lat - (yv - H / 2) / s });
  };
  const glides = useRef(1000);
  useEffect(() => {
    if (focus) glideTo(focus, focus.n);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.n]);

  // ---- Gestures: drag, pinch, hold ----
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const box = useRef<any>(null);
  const rect = () => {
    const el = box.current as unknown as { getBoundingClientRect?: () => { left: number; top: number } } | null;
    return el?.getBoundingClientRect?.() ?? { left: 0, top: 0 };
  };
  const g = useRef({ start: cam, pinch: 0, moved: false, x: 0, y: 0, timer: null as ReturnType<typeof setTimeout> | null });
  const cb = useRef({ onHold, onTouch, k: world.k, W, H, pins, glideTo });
  cb.current = { onHold, onTouch, k: world.k, W, H, pins, glideTo };
  const zoomAt = (factor: number, x: number, y: number) => {
    const c = camRef.current;
    const { k, W: w, H: h } = cb.current;
    const s = Math.min(MAX_S, Math.max(MIN_S, c.s * factor));
    const p = unproject(c, k, w, h, x, y);
    // Keep the point under the finger still.
    dragTo({ s, x: p.lon * k - (x - w / 2) / s, y: -p.lat - (y - h / 2) / s });
  };
  const pinchGap = (ts: { pageX: number; pageY: number }[]) => Math.hypot(ts[0].pageX - ts[1].pageX, ts[0].pageY - ts[1].pageY);
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => {
          const st = g.current;
          st.start = camRef.current;
          st.moved = false;
          st.pinch = 0;
          cb.current.onTouch();
          const r = rect();
          const x = e.nativeEvent.pageX - r.left;
          const y = e.nativeEvent.pageY - r.top;
          st.x = x;
          st.y = y;
          if (st.timer) clearTimeout(st.timer);
          st.timer = setTimeout(() => {
            st.timer = null;
            if (st.moved) return;
            const c = camRef.current;
            cb.current.onHold(unproject(c, cb.current.k, cb.current.W, cb.current.H, x, y));
          }, HOLD_MS);
        },
        onPanResponderMove: (e, gs) => {
          const st = g.current;
          const ts = e.nativeEvent.touches as unknown as { pageX: number; pageY: number }[] | undefined;
          if (Math.abs(gs.dx) + Math.abs(gs.dy) > 6 || (ts && ts.length > 1)) {
            st.moved = true;
            if (st.timer) clearTimeout(st.timer), (st.timer = null);
          }
          if (ts && ts.length > 1) {
            const gap = pinchGap(ts);
            if (!st.pinch) {
              st.pinch = gap;
              st.start = camRef.current;
              return;
            }
            const r = rect();
            const mx = (ts[0].pageX + ts[1].pageX) / 2 - r.left;
            const my = (ts[0].pageY + ts[1].pageY) / 2 - r.top;
            camRef.current = st.start;
            zoomAt(gap / st.pinch, mx, my);
            return;
          }
          if (!st.moved || st.pinch) return;
          const s0 = st.start;
          dragTo({ s: s0.s, x: s0.x - gs.dx / s0.s, y: s0.y - gs.dy / s0.s });
        },
        onPanResponderRelease: () => {
          const st = g.current;
          const tap = !!st.timer && !st.moved; // let go before the hold fired, without moving
          if (st.timer) clearTimeout(st.timer), (st.timer = null);
          if (!tap) return;
          // Tapped a dot: glide to it.
          const { k, W: w, H: h, pins: ps } = cb.current;
          const at = projector(camRef.current, k, w, h);
          let best: { lat: number; lon: number } | null = null;
          let bestD = 26;
          for (const p of ps) {
            const q = at(p);
            const d = Math.hypot(q.x - st.x, q.y - st.y);
            if (d < bestD) (best = p), (bestD = d);
          }
          if (best) cb.current.glideTo(best, ++glides.current);
        },
        onPanResponderTerminate: () => {
          const st = g.current;
          if (st.timer) clearTimeout(st.timer), (st.timer = null);
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // Mouse wheel / trackpad zoom (preview on a computer).
  useEffect(() => {
    const el = box.current as unknown as HTMLElement | null;
    if (!el?.addEventListener) return;
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(Math.exp(-ev.deltaY / 300), ev.clientX - r.left, ev.clientY - r.top);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- Drawing ----
  const project = projector(cam, world.k, W, H);
  const zoomed = viewKm(cam, W) < LABELS_UNDER_KM;
  const jobPts = jobPins.map((j) => project(j));
  const placePts = placePins.map((p) => project(p));
  // Names only when zoomed in, each on the side that doesn't overlap.
  const labelled = zoomed
    ? [
        ...placePins.map((p, i) => ({ key: p.key, ...placePts[i], text: p.label })),
        ...jobPins.map((j, i) => ({ key: j.key, ...jobPts[i], text: j.label })),
      ]
    : [];
  const sides = zoomed
    ? placeLabels(labelled, [...placePts, ...jobPts].map((p) => ({ ...p, r: DOT / 2 })), W, H)
    : {};
  const busy = [
    ...[...placePts, ...jobPts].map((p) => ({ x: p.x - 12, y: p.y - 12, w: 24, h: 24 })),
    ...labelled.map((l) => labelBox(l.x, l.y, labelWidth(l.text), sides[l.key] ?? 'right')),
  ];
  const pinPt = pin ? project(pin) : null;
  const current = replay.current(stops);

  return (
    <View
      ref={box}
      style={StyleSheet.absoluteFill}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      {...responder.panHandlers}
      accessibilityLabel="Map of today. Hold to add a stop."
    >
      <Svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0 }}>
        <GoldCoastLayer cam={cam} k={world.k} W={W} H={H} busy={busy} />

        {playing &&
          trips.map((t, i) => {
            const look = tripLook(i, state);
            if (look === 'hidden') return null;
            return (
              <Polyline
                key={i}
                points={t.coords.map((c) => { const p = project(c); return `${p.x},${p.y}`; }).join(' ')}
                stroke={look === 'strong' ? TRIP_COLOUR : TRIP_FADED}
                strokeWidth={look === 'strong' ? 5 : 4}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            );
          })}

        {!playing && jobPts.length >= 2 && <RouteLine jobs={jobPts} seed={seed} />}

        {/* Places: white dots. Jobs: blue dots, drawn last, on top of the line. */}
        {placePins.map((p, i) => (
          <Circle key={p.key} cx={placePts[i].x} cy={placePts[i].y} r={DOT / 2 - 2} fill="#fff" stroke="#C8CED4" strokeWidth={2} />
        ))}
        {jobPins.map((j, i) => (
          <G key={j.key}>
            <Circle cx={jobPts[i].x} cy={jobPts[i].y} r={9} fill="#fff" />
            <Circle cx={jobPts[i].x} cy={jobPts[i].y} r={6.5} fill={colors.route} />
          </G>
        ))}
        {labelled.map((l) => {
          const side = sides[l.key] ?? 'right';
          const b = labelBox(l.x, l.y, labelWidth(l.text), side);
          const anchor = side === 'right' ? 'start' : side === 'left' ? 'end' : 'middle';
          const tx = side === 'right' ? b.x : side === 'left' ? b.x + b.w : b.x + b.w / 2;
          return (
            <G key={`t${l.key}`}>
              <SvgText x={tx} y={b.y + b.h / 2 + 5} fontSize={LABEL_FONT} fontWeight="700" fontFamily={MAP_FONT} textAnchor={anchor} fill="#fff" stroke="#fff" strokeWidth={4} strokeLinejoin="round">
                {l.text}
              </SvgText>
              <SvgText x={tx} y={b.y + b.h / 2 + 5} fontSize={LABEL_FONT} fontWeight="700" fontFamily={MAP_FONT} textAnchor={anchor} fill={colors.route}>
                {l.text}
              </SvgText>
            </G>
          );
        })}

        {pinPt && (
          <G>
            <Circle cx={pinPt.x} cy={pinPt.y} r={3} fill="rgba(0,0,0,0.25)" />
            <Path
              d={`M${pinPt.x} ${pinPt.y} C ${pinPt.x - 3} ${pinPt.y - 12}, ${pinPt.x - 13} ${pinPt.y - 18}, ${pinPt.x - 13} ${pinPt.y - 28} A 13 13 0 1 1 ${pinPt.x + 13} ${pinPt.y - 28} C ${pinPt.x + 13} ${pinPt.y - 18}, ${pinPt.x + 3} ${pinPt.y - 12}, ${pinPt.x} ${pinPt.y} Z`}
              fill={pinColour}
            />
            <Circle cx={pinPt.x} cy={pinPt.y - 28} r={5} fill="#fff" />
          </G>
        )}
      </Svg>

      <View style={[mapBtn.column, { top: topInset + 12 }]}>
        {userCam && (
          <Pressable style={mapBtn.btn} onPress={() => setUserCam(null)} accessibilityRole="button" accessibilityLabel="Show the whole day">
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
    </View>
  );
}
