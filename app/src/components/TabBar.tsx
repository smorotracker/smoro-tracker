import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';
import { BriefcaseIcon, CalendarIcon, GearIcon, PiggyIcon } from './icons';

export type Tab = 'today' | 'history' | 'savings' | 'settings';

const tabs: { key: Tab; label: string; Icon: typeof BriefcaseIcon }[] = [
  { key: 'today', label: 'Workday', Icon: BriefcaseIcon },
  { key: 'history', label: 'History', Icon: CalendarIcon },
  { key: 'savings', label: 'Savings', Icon: PiggyIcon },
  { key: 'settings', label: 'Settings', Icon: GearIcon },
];

/** Floating pill tab bar. Active tab = light-blue pill. */
export function TabBar({ tab, onChange, dot }: { tab: Tab; onChange: (t: Tab) => void; dot?: Tab }) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[s.wrap, { paddingBottom: Math.max(insets.bottom - 6, 12) }]}>
      <View style={s.bar}>
        {tabs.map(({ key, label, Icon }) => {
          const on = key === tab;
          const color = on ? colors.text : colors.sub;
          return (
            <Pressable
              key={key}
              style={[s.item, on && s.itemOn]}
              onPress={() => onChange(key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
            >
              <View>
                <Icon color={color} />
                {dot === key && <View style={s.dot} accessibilityLabel="Something to check" />}
              </View>
              <Text style={[s.label, { color }]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export const TAB_BAR_SPACE = 120; // scroll padding so content clears the floating bar

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 14 },
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 6,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 9, borderRadius: 999, gap: 3 },
  itemOn: { backgroundColor: colors.accent },
  label: { fontSize: 14, fontWeight: '700' },
  dot: {
    position: 'absolute',
    top: -2,
    right: -6,
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: colors.redDot,
    borderWidth: 2,
    borderColor: colors.card,
  },
});
