// Status at the top of the map (codie, 13 Dec 2026): a pulsing dot (green = location tracking on,
// red = off), the words, and a pill with where you are now and for how long.
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Platform, StyleSheet, Text, View } from 'react-native';
import type { DayResult } from '../../engine/types';
import { statusLine } from './statusLine';
import { useApp } from '../../state/AppState';

const GREEN = '#22C55E';
const RED = '#EF4444';
const native = Platform.OS !== 'web';

export function MapStatus({ r }: { r: DayResult | null }) {
  const { settings, now } = useApp();
  const on = !!(settings.demo || settings.tracking);
  const colour = on ? GREEN : RED;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (reduce) return;
        loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1600, useNativeDriver: native }));
        loop.start();
      });
    return () => loop?.stop();
  }, [pulse]);

  const line = statusLine(r, now);
  const ring = {
    opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }),
    transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] }) }],
  };

  return (
    <View style={s.wrap} pointerEvents="none" accessible accessibilityLabel={`Location tracking ${on ? 'on' : 'off'}. ${line.title} ${line.small}`}>
      <View style={s.dotBox}>
        <Animated.View style={[s.ring, { backgroundColor: colour }, ring]} />
        <View style={[s.dot, { backgroundColor: colour }]} />
      </View>
      <Text style={s.title}>{on ? 'Location tracking on' : 'Location tracking off'}</Text>
      <View style={s.pill}>
        <Text style={s.pillText} numberOfLines={1}>
          {line.title}
          {line.small ? <Text style={s.small}>{'  •  '}{line.small}</Text> : null}
        </Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, top: 6, alignItems: 'center' },
  dotBox: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  ring: { position: 'absolute', width: 14, height: 14, borderRadius: 7 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: '#fff' },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: '#1C2833',
    textShadowColor: 'rgba(255,255,255,0.9)',
    textShadowRadius: 6,
    textShadowOffset: { width: 0, height: 0 },
  },
  pill: {
    marginTop: 8,
    maxWidth: '72%',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: 'rgba(14,20,27,0.82)',
  },
  pillText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  small: { color: 'rgba(255,255,255,0.6)', fontSize: 13, fontWeight: '500' },
});
