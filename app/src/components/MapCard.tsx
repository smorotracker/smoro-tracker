import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { fmtHM, Stop } from '../data';
import { colors, radius } from '../theme';

// Demo map: a drawn stand-in for the pale grey basemap ("Map 6").
// In the real app this card would hold a live map view.

const W = 340;
const H = 210;

export function MapCard({ stops }: { stops: Stop[] }) {
  const pins = stops.filter((s) => s.x !== undefined);
  const [step, setStep] = useState<number | null>(null); // replay: index of pin reached
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopReplay = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setStep(null);
  };

  const startReplay = () => {
    stopReplay();
    setStep(0);
    timer.current = setInterval(() => {
      setStep((i) => {
        if (i === null) return null;
        if (i >= pins.length - 1) {
          if (timer.current) clearInterval(timer.current);
          return i;
        }
        return i + 1;
      });
    }, 1700);
  };

  useEffect(() => () => stopReplay(), []);

  const replaying = step !== null;
  const current = replaying ? pins[step] : null;

  return (
    <View style={s.card}>
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
        <Rect x="0" y="0" width={W} height={H} fill={colors.mapLand} />
        {/* water */}
        <Path d="M -10 20 C 60 40, 120 0, 170 18 S 260 40, 350 8 L 350 -10 L -10 -10 Z" fill={colors.mapWater} />
        {/* parks */}
        <Rect x="140" y="140" width="60" height="40" rx="6" fill="#E2E6DF" />
        <Rect x="20" y="60" width="44" height="34" rx="6" fill="#E2E6DF" />
        {/* roads */}
        <G stroke={colors.mapRoad} strokeLinecap="round" fill="none">
          <Path d="M -10 150 C 80 140, 160 100, 350 120" strokeWidth={7} />
          <Path d="M 120 -10 C 130 60, 100 140, 110 230" strokeWidth={5} />
          <Path d="M -10 190 L 350 175" strokeWidth={4} />
          <Path d="M 230 -10 L 250 230" strokeWidth={4} />
          <Path d="M -10 100 L 350 70" strokeWidth={3} />
          <Path d="M 180 230 L 330 30" strokeWidth={3} />
        </G>

        {/* route lines */}
        {pins.slice(1).map((p, i) => {
          const a = pins[i];
          let opacity = 0.9;
          if (replaying) {
            if (i + 1 > step) opacity = 0; // later: hidden
            else if (i + 1 < step) opacity = 0.25; // earlier: faded
          }
          return (
            <Polyline
              key={p.id}
              points={`${a.x},${a.y} ${p.x},${p.y}`}
              stroke={colors.orange}
              strokeWidth={4}
              strokeLinecap="round"
              opacity={opacity}
            />
          );
        })}

        {/* pins */}
        {pins.map((p, i) => {
          const named = p.kind !== 'job';
          const hidden = replaying && i > step!;
          return (
            <G key={p.id} opacity={hidden ? 0.15 : 1}>
              <Circle cx={p.x} cy={p.y} r={13} fill={named ? colors.black : colors.orange} stroke="#fff" strokeWidth={3} />
              <SvgText
                x={p.x}
                y={(p.y ?? 0) + 5}
                fontSize="13"
                fontWeight="800"
                fontFamily="Helvetica, Arial, sans-serif"
                textAnchor="middle"
                fill={named ? '#fff' : colors.black}
              >
                {p.pin}
              </SvgText>
            </G>
          );
        })}
      </Svg>

      {current && (
        <View style={s.label}>
          <Text style={s.labelTitle}>{current.label}</Text>
          <Text style={s.labelSub}>
            {current.arrive ? `Arrived ${current.arrive}` : `Left ${current.leave}`}
            {current.minutes ? ` · ${fmtHM(current.minutes)}` : ''}
          </Text>
        </View>
      )}

      {replaying ? (
        <Pressable onPress={stopReplay} style={[s.fab, { backgroundColor: '#fff' }]}>
          <Text style={[s.fabText, { color: colors.black }]}>✕</Text>
        </Pressable>
      ) : (
        <Pressable onPress={startReplay} style={s.fab}>
          <Text style={s.fabText}>▶</Text>
        </Pressable>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginBottom: 14,
    borderRadius: radius,
    overflow: 'hidden',
    backgroundColor: colors.mapLand,
  },
  fab: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  fabText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  label: {
    position: 'absolute',
    left: 12,
    top: 12,
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  labelTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  labelSub: { fontSize: 14, color: colors.sub, marginTop: 2 },
});
