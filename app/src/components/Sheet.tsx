import { createContext, ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Dimensions, Easing, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

// iOS-style bottom sheet: the backdrop fades while the sheet slides up on its own.
// Drag the top bar down to close it. Reduce Motion skips the movement.

const native = Platform.OS !== 'web';

/** How many pop-up sheets are open. The home sheet under them ignores drags while any is. */
export const openSheets = { count: 0 };

// ---- Inline panels (codie, 13 Dec 2026): no pop-ups over the map ----
// Inside the map tabs, a Sheet doesn't pop up. It opens as a page inside the main sheet above the map,
// with its title and Done at the top. Profile (settings) has no host, so its sheets still pop up.

export type Panel = { id: number; order: number; title: string; onClose: () => void; children: ReactNode };

/** Holds the open panels. Only the panel view listens, so updating a panel never re-renders the tab. */
export class PanelHost {
  private panels = new Map<number, Panel>();
  private listeners = new Set<() => void>();
  constructor(private onAny: (open: boolean) => void) {}
  set(id: number, p: Panel | null) {
    const had = this.panels.size > 0;
    if (p) this.panels.set(id, p);
    else if (!this.panels.delete(id)) return;
    this.listeners.forEach((f) => f());
    if (had !== this.panels.size > 0) this.onAny(this.panels.size > 0);
  }
  all(): Panel[] {
    return [...this.panels.values()].sort((a, b) => a.order - b.order);
  }
  /** The newest open panel. */
  top(): Panel | null {
    let best: Panel | null = null;
    this.panels.forEach((p) => (best = !best || p.order > best.order ? p : best));
    return best;
  }
  subscribe(f: () => void) {
    this.listeners.add(f);
    return () => void this.listeners.delete(f);
  }
}

export const PanelHostCtx = createContext<PanelHost | null>(null);
let nextId = 1;
let nextOrder = 1;

function InlineSheet({ host, visible, title, onClose, children }: { host: PanelHost; visible: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const id = useRef(nextId++).current;
  const order = useRef(0);
  // Every render: hand the latest content to the panel view.
  useEffect(() => {
    if (visible) {
      if (!order.current) order.current = nextOrder++;
      host.set(id, { id, order: order.current, title, onClose, children });
    } else {
      order.current = 0;
      host.set(id, null);
    }
  });
  useEffect(() => () => host.set(id, null), [host, id]);
  return null;
}

/**
 * The open panels, shown inside the main sheet: title and Done, then the content. All stay mounted
 * (a panel can open another, like Fix times inside a History day); only the newest shows.
 * Content elements are passed through unchanged, so React skips them when only this view updates.
 */
export function PanelView({ host }: { host: PanelHost }) {
  const [, tick] = useState(0);
  useEffect(() => host.subscribe(() => tick((n) => n + 1)), [host]);
  const all = host.all();
  const top = host.top();
  return (
    <>
      {all.map((p) => (
        <View key={p.id} style={p !== top ? s.hidden : undefined}>
          <View style={s.inlineHeader}>
            <Text style={s.title} numberOfLines={2}>{p.title}</Text>
            <Pressable onPress={p.onClose} hitSlop={14} accessibilityRole="button">
              <Text style={s.done}>Done</Text>
            </Pressable>
          </View>
          {p.children}
        </View>
      ))}
    </>
  );
}

export function Sheet(props: { visible: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const host = useContext(PanelHostCtx);
  return host ? <InlineSheet host={host} {...props} /> : <ModalSheet {...props} />;
}

function ModalSheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const [shown, setShown] = useState(visible);
  const fade = useRef(new Animated.Value(0)).current;
  const lift = useRef(new Animated.Value(1)).current; // 1 = fully down (hidden), 0 = up
  const drag = useRef(new Animated.Value(0)).current;
  const height = Dimensions.get('window').height;
  const reduce = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((r) => (reduce.current = r))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!shown) return;
    openSheets.count += 1;
    return () => {
      openSheets.count -= 1;
    };
  }, [shown]);

  useEffect(() => {
    if (visible) {
      setShown(true);
      drag.setValue(0);
      if (reduce.current) {
        fade.setValue(1);
        lift.setValue(0);
        return;
      }
      Animated.parallel([
        Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: native }),
        Animated.spring(lift, { toValue: 0, useNativeDriver: native, damping: 26, stiffness: 260, mass: 1 }),
      ]).start();
    } else if (shown) {
      if (reduce.current) {
        setShown(false);
        return;
      }
      Animated.parallel([
        Animated.timing(fade, { toValue: 0, duration: 180, useNativeDriver: native }),
        Animated.timing(lift, { toValue: 1, duration: 200, easing: Easing.in(Easing.quad), useNativeDriver: native }),
      ]).start(() => setShown(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 110 || g.vy > 1) onCloseRef.current();
        else Animated.spring(drag, { toValue: 0, useNativeDriver: native, damping: 20, stiffness: 300 }).start();
      },
    }),
  ).current;

  const translateY = Animated.add(
    lift.interpolate({ inputRange: [0, 1], outputRange: [0, height] }),
    drag,
  );

  return (
    <Modal visible={shown} animationType="none" transparent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, s.backdrop, { opacity: fade }]}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close" />
      </Animated.View>
      {/* Lifts the sheet above the keyboard so text boxes stay in view. */}
      <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined} pointerEvents="box-none">
        <Animated.View style={[s.sheet, { transform: [{ translateY }] }]}>
          <View {...pan.panHandlers} style={s.handle}>
            <View style={s.grabber} />
            <View style={s.header}>
              <Text style={s.title}>{title}</Text>
              <Pressable onPress={onClose} hitSlop={14} accessibilityRole="button">
                <Text style={s.done}>Done</Text>
              </Pressable>
            </View>
          </View>
          <ScrollView contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.5)' },
  fill: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    borderBottomWidth: 0,
  },
  handle: { userSelect: 'none' } as object,
  grabber: {
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.silver,
    alignSelf: 'center',
    marginTop: 8,
  },
  hidden: { display: 'none' },
  inlineHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 20, paddingBottom: 12 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  title: { fontSize: 22, fontWeight: '800', color: colors.text },
  done: { fontSize: 17, fontWeight: '700', color: colors.orange },
});
