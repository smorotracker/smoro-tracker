import { ReactNode, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Dimensions, Easing, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

// iOS-style bottom sheet: the backdrop fades while the sheet slides up on its own.
// Drag the top bar down to close it. Reduce Motion skips the movement.

const native = Platform.OS !== 'web';

/** How many pop-up sheets are open. The home sheet under them ignores drags while any is. */
export const openSheets = { count: 0 };

export function Sheet({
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
