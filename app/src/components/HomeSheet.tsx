// The Workday sheet over the full-screen map (codie, 13 Dec 2026).
// Three resting places: menu (sheet up, nearly full), half (map on top, menu below) and map (sheet down,
// just the top of the day showing). Drag it anywhere; flick to jump. Scrolling the menu up opens it fully.
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, NativeScrollEvent, NativeSyntheticEvent, PanResponder, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { colors } from '../theme';
import { openSheets } from './Sheet';
import { TAB_BAR_SPACE } from './TabBar';

export type Snap = 'menu' | 'half' | 'map';

const TOP_GAP = 6; // fully open: this much map still shows at the top
const PEEK = TAB_BAR_SPACE + 44; // sheet down: just the handle above the tab bar
const native = Platform.OS !== 'web';

/** A tab's content: the home sheet already scrolls, so this is a plain view. */
export function Body({ children }: { children: ReactNode }) {
  return <View>{children}</View>;
}

export function snapY(snap: Snap, h: number) {
  if (snap === 'menu') return TOP_GAP;
  if (snap === 'half') return Math.round(h * 0.44);
  return Math.max(TOP_GAP, h - PEEK);
}

export function HomeSheet({
  height,
  snap,
  onSnap,
  children,
  panel,
  panelOpen,
}: {
  height: number; // the space the map and sheet share
  snap: Snap;
  onSnap: (s: Snap) => void;
  children: ReactNode;
  panel?: ReactNode; // an open page (Fix times, New stop…) shown in place of the tab
  panelOpen?: boolean;
}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const scroller = useRef<any>(null);
  useEffect(() => {
    scroller.current?.scrollTo({ y: 0, animated: false });
  }, [panelOpen]);
  const y = useRef(new Animated.Value(snapY(snap, height))).current;
  const yNow = useRef(snapY(snap, height));
  const scrollTop = useRef(0);
  const reduce = useRef(false);
  const [atMenu, setAtMenu] = useState(snap === 'menu');
  const cb = useRef({ snap, onSnap, height });
  cb.current = { snap, onSnap, height };

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((r) => (reduce.current = r)).catch(() => {});
    const id = y.addListener(({ value }) => (yNow.current = value));
    return () => y.removeListener(id);
  }, [y]);

  // Glide to the resting place whenever it (or the screen size) changes.
  useEffect(() => {
    const to = snapY(snap, height);
    setAtMenu(snap === 'menu');
    if (reduce.current) {
      y.setValue(to);
      return;
    }
    Animated.spring(y, { toValue: to, useNativeDriver: native, damping: 26, stiffness: 260, mass: 0.9 }).start();
  }, [snap, height, y]);

  const responder = useMemo(() => {
    let startY = 0;
    const nearest = (at: number, vy: number) => {
      const h = cb.current.height;
      const aim = at + vy * 180; // a flick carries on a bit
      const order: Snap[] = ['menu', 'half', 'map'];
      return order.reduce((best, s2) => (Math.abs(snapY(s2, h) - aim) < Math.abs(snapY(best, h) - aim) ? s2 : best), 'half' as Snap);
    };
    const grab = (dx: number, dy: number) => {
      if (openSheets.count > 0) return false;
      if (Math.abs(dy) < 8 || Math.abs(dy) < Math.abs(dx)) return false;
      // Fully open: the menu scrolls, unless it's at the top and you pull down.
      if (cb.current.snap === 'menu') return dy > 0 && scrollTop.current <= 0;
      return true;
    };
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => grab(g.dx, g.dy),
      onMoveShouldSetPanResponder: (_, g) => grab(g.dx, g.dy),
      onPanResponderGrant: () => {
        y.stopAnimation();
        startY = yNow.current;
      },
      onPanResponderMove: (_, g) => {
        const h = cb.current.height;
        y.setValue(Math.min(snapY('map', h), Math.max(TOP_GAP, startY + g.dy)));
      },
      onPanResponderRelease: (_, g) => {
        const next = nearest(startY + g.dy, g.vy);
        if (next === cb.current.snap) {
          // Same place: spring back.
          Animated.spring(y, { toValue: snapY(next, cb.current.height), useNativeDriver: native, damping: 26, stiffness: 260 }).start();
        }
        cb.current.onSnap(next);
      },
      onPanResponderTerminate: () => {
        Animated.spring(y, { toValue: snapY(cb.current.snap, cb.current.height), useNativeDriver: native }).start();
      },
    });
  }, [y]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollTop.current = e.nativeEvent.contentOffset.y;
  };
  // Tap the handle: down to the map, or back up to the menu.
  const toggle = () => onSnap(snap === 'map' ? 'half' : snap === 'half' ? 'menu' : 'map');

  return (
    <Animated.View style={[s.sheet, { height: height - TOP_GAP, transform: [{ translateY: y }] }]} {...responder.panHandlers}>
      <Pressable onPress={toggle} style={s.handleHit} accessibilityRole="button" accessibilityLabel={snap === 'map' ? 'Show the menu' : 'Show the map'}>
        <View style={s.handle} />
      </Pressable>
      <ScrollView
        ref={scroller}
        keyboardShouldPersistTaps="handled"
        scrollEnabled={atMenu}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE }}
        showsVerticalScrollIndicator={false}
      >
        <View style={panelOpen ? { display: 'none' } : undefined}>{children}</View>
        {panel}
      </ScrollView>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    backgroundColor: colors.bg,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: -4 },
    elevation: 12,
    overflow: 'hidden',
  },
  handleHit: { alignItems: 'center', paddingTop: 10, paddingBottom: 12 },
  handle: { width: 44, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.28)' },
});
