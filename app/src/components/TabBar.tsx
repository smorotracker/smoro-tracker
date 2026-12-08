import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';

export type Tab = 'today' | 'history' | 'settings';

const tabs: { key: Tab; label: string; icon: string }[] = [
  { key: 'today', label: 'Today', icon: '◉' },
  { key: 'history', label: 'History', icon: '▦' },
  { key: 'settings', label: 'Settings', icon: '⚙︎' },
];

export function TabBar({ tab, onChange, dot }: { tab: Tab; onChange: (t: Tab) => void; dot?: Tab }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {tabs.map((t) => {
        const on = t.key === tab;
        return (
          <Pressable key={t.key} style={s.item} onPress={() => onChange(t.key)}>
            <View>
              <Text style={[s.icon, { color: on ? colors.orange : colors.sub }]}>{t.icon}</Text>
              {dot === t.key && <View style={s.dot} accessibilityLabel="Something to check" />}
            </View>
            <Text style={[s.label, { color: on ? colors.orange : colors.sub }]}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.silver,
    paddingTop: 8,
  },
  item: { flex: 1, alignItems: 'center' },
  icon: { fontSize: 22 },
  label: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  dot: {
    position: 'absolute',
    top: 0,
    right: -6,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#E5322D',
    borderWidth: 1.5,
    borderColor: '#fff',
  },
});
