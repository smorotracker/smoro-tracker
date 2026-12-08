// "Draw, then sweep" route line (codie's spec, 8 Dec 2026). One loop = 5 s, forever, no delay:
//   0–35%    line draws in, first job to last (ease-out)
//   38–78%   one beam sweeps start to end (cubic-bezier(.45,0,.55,1))
//   92–100%  line fades out, then the loop restarts and the line draws in again.
// Exactly one glow path and one core path. Job dots are drawn by the caller, on top.
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing } from 'react-native';
import { Defs, FeGaussianBlur, Filter, G, Path } from 'react-native-svg';
import { buildRoutePath, Pt, routeLength } from './routePath';

// Colours picked by codie (8 Dec 2026): navy line, blue beam, pale core.
export const ROUTE_COLOURS = {
  base: '#3E5468',
  glow: '#7DD3FC',
  core: '#CFF1FF', // pale tint: a white core disappears on the pale map
};

const LOOP_MS = 5000;
const EASE_OUT = Easing.bezier(0, 0, 0.58, 1);
const SWEEP = Easing.bezier(0.45, 0, 0.55, 1);

const AnimatedPath = Animated.createAnimatedComponent(Path);

export function RouteLine({ jobs, seed, filterId = 'gC' }: { jobs: Pt[]; seed: string; filterId?: string }) {
  const d = useMemo(() => buildRoutePath(jobs, seed), [jobs, seed]);
  const L = useMemo(() => routeLength(d), [d]);
  const k = L / 1000; // the spec's numbers are in pathLength="1000" units
  const clock = useRef(new Animated.Value(0)).current;
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (reduce || !d) return;
    clock.setValue(0);
    const loop = Animated.loop(Animated.timing(clock, { toValue: 1, duration: LOOP_MS, easing: Easing.linear, useNativeDriver: false }));
    loop.start();
    return () => loop.stop();
  }, [clock, reduce, d]);

  if (!d) return null;

  if (reduce) {
    // prefers-reduced-motion: solid line, no beam.
    return <Path d={d} fill="none" stroke={ROUTE_COLOURS.base} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />;
  }

  // .base — dr keyframes: 0% offset 1000 / opacity 1, 35% offset 0, 92% opacity 1, 100% offset 0 / opacity 0
  const baseOffset = clock.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1000 * k, 0, 0], easing: EASE_OUT });
  const baseOpacity = clock.interpolate({ inputRange: [0, 0.92, 1], outputRange: [1, 1, 0], easing: EASE_OUT });
  // .lt — sw keyframes: 0%,38% offset 70 / opacity 0, 40% opacity 1, 78% offset -1000 / opacity 1, 100% offset -1000 / opacity 0
  const beamOffset = clock.interpolate({ inputRange: [0, 0.38, 0.78, 1], outputRange: [70 * k, 70 * k, -1000 * k, -1000 * k], easing: SWEEP });
  const beamOpacity = clock.interpolate({ inputRange: [0, 0.38, 0.4, 0.78, 1], outputRange: [0, 0, 1, 1, 0], easing: SWEEP });

  const beam = { fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, strokeDasharray: [70 * k, 2000 * k] };

  return (
    <G>
      <Defs>
        <Filter id={filterId} x="-50%" y="-50%" width="200%" height="200%">
          <FeGaussianBlur stdDeviation={4} />
        </Filter>
      </Defs>
      <AnimatedPath
        d={d}
        fill="none"
        stroke={ROUTE_COLOURS.base}
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={[1000 * k, 1000 * k]}
        strokeDashoffset={baseOffset}
        opacity={baseOpacity}
      />
      <AnimatedPath d={d} {...beam} stroke={ROUTE_COLOURS.glow} strokeWidth={9} filter={`url(#${filterId})`} strokeDashoffset={beamOffset} opacity={beamOpacity} />
      <AnimatedPath d={d} {...beam} stroke={ROUTE_COLOURS.core} strokeWidth={2.5} strokeDashoffset={beamOffset} opacity={beamOpacity} />
    </G>
  );
}
