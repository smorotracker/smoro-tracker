import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { tap } from '../services/haptics';
import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';

export type Tab = 'today' | 'history' | 'savings' | 'settings';

const tabs: { key: Tab; label: string; icon: (c: string) => ReactNode }[] = [
  { key: 'today', label: 'Workday', icon: (c) => <Feather name="briefcase" size={24} color={c} /> },
  { key: 'history', label: 'History', icon: (c) => <Feather name="calendar" size={24} color={c} /> },
  { key: 'savings', label: 'Savings', icon: (c) => <MaterialCommunityIcons name="piggy-bank-outline" size={26} color={c} /> },
  { key: 'settings', label: 'Settings', icon: (c) => <Feather name="settings" size={24} color={c} /> },
];

/** Space to leave at the bottom of each screen so the floating bar doesn't cover content. */
export const TAB_BAR_SPACE = 120;

/** Floating pill tab bar. The active tab is a filled light-blue pill. */
export function TabBar({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.bar, { bottom: Math.max(insets.bottom - 8, 10) }]}>
      {tabs.map((t) => {
        const on = t.key === tab;
        const color = on ? '#FFFFFF' : colors.sub;
        return (
          <Pressable
            key={t.key}
            style={[s.item, on && s.active]}
            onPress={() => {
              if (t.key !== tab) tap();
              onChange(t.key);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
          >
            {t.icon(color)}
            <Text style={[s.label, { color }]}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: 40,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 6,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: 34, gap: 3 },
  active: { backgroundColor: colors.orange },
  label: { fontSize: 14, fontWeight: '700' },
});
