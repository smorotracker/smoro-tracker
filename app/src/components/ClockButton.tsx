import { Feather } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { tap } from '../services/haptics';
import { colors } from '../theme';

const HOLD_MS = 600;

/** Hold to clock on / off, so a phone in a pocket can't do it by accident. The fill shows the hold. */
export function ClockButton({ kind, onDone }: { kind: 'on' | 'off'; onDone: () => void }) {
  const fill = useRef(new Animated.Value(0)).current;
  const [hint, setHint] = useState(false);
  const on = kind === 'on';
  const label = on ? 'Clock on' : 'Clock off';

  const start = () => {
    setHint(false);
    Animated.timing(fill, { toValue: 1, duration: HOLD_MS, easing: Easing.linear, useNativeDriver: false }).start();
  };
  const cancel = () => Animated.timing(fill, { toValue: 0, duration: 150, useNativeDriver: false }).start();
  const done = () => {
    tap();
    fill.setValue(0);
    AccessibilityInfo.announceForAccessibility?.(on ? 'Clocked on' : 'Clocked off');
    onDone();
  };

  return (
    <View>
      <Pressable
        onPressIn={start}
        onPressOut={cancel}
        onLongPress={done}
        delayLongPress={HOLD_MS}
        onPress={() => setHint(true)}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={`Hold to ${label.toLowerCase()}`}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={(e) => e.nativeEvent.actionName === 'activate' && done()}
        style={[s.btn, on ? s.onBtn : s.offBtn]}
      >
        <Animated.View
          pointerEvents="none"
          style={[s.fill, on ? s.onFill : s.offFill, { width: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}
        />
        <Feather name={on ? 'play' : 'square'} size={20} color={on ? colors.bg : colors.text} />
        <Text style={[s.text, { color: on ? colors.bg : colors.text }]}>{label}</Text>
      </Pressable>
      <Text style={s.hint}>{hint ? `Hold the button to ${label.toLowerCase()}.` : on ? 'Hold to start your day yourself.' : 'Hold to finish your day now.'}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  btn: { marginTop: 18, height: 56, borderRadius: 999, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, overflow: 'hidden' },
  onBtn: { backgroundColor: colors.orange },
  offBtn: { backgroundColor: colors.pill, borderWidth: 1, borderColor: colors.line },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  onFill: { backgroundColor: '#B9E8FD' },
  offFill: { backgroundColor: '#2E3D4D' },
  text: { fontSize: 18, fontWeight: '800' },
  hint: { marginTop: 8, fontSize: 14, color: colors.sub, textAlign: 'center' },
});
