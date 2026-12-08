import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { colors, radius } from '../theme';

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle | ViewStyle[] }) {
  return <View style={[s.card, style]}>{children}</View>;
}

/** Small grey label at the top of a card ("Working time today"). */
export function CardLabel({ children, style }: { children: ReactNode; style?: TextStyle }) {
  return <Text style={[s.cardLabel, style]}>{children}</Text>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text style={s.section}>{children}</Text>;
}

type Tone = 'accent' | 'green' | 'amber' | 'grey';

export function Pill({ text, tone = 'accent', dot, small }: { text: string; tone?: Tone; dot?: boolean; small?: boolean }) {
  const fg = { accent: colors.accent, green: colors.green, amber: colors.amber, grey: colors.sub }[tone];
  const bg = { accent: colors.raised, green: colors.greenSoft, amber: colors.amberSoft, grey: colors.raised }[tone];
  return (
    <View style={[s.pill, small && s.pillSmall, { backgroundColor: bg }]}>
      {dot && <View style={[s.pillDot, { backgroundColor: fg }]} />}
      <Text style={[s.pillText, small && { fontSize: 14 }, { color: dot ? colors.text : fg }]}>{text}</Text>
    </View>
  );
}

/**
 * primary: light-blue fill. secondary: dark pill, white text. link: dark pill, blue text.
 * dark: near-black pill (Replay).
 */
export function Button({
  title,
  onPress,
  kind = 'primary',
  style,
  small,
  icon,
}: {
  title: string;
  onPress?: () => void;
  kind?: 'primary' | 'secondary' | 'link' | 'dark';
  style?: ViewStyle;
  small?: boolean;
  icon?: ReactNode;
}) {
  const bg = { primary: colors.accent, secondary: colors.raised, link: colors.raised, dark: colors.replayBtn }[kind];
  const fg = { primary: colors.accentInk, secondary: colors.text, link: colors.accent, dark: colors.text }[kind];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [s.btn, small ? s.btnSmall : s.btnFull, { backgroundColor: bg, opacity: pressed ? 0.75 : 1 }, style]}
    >
      {icon}
      <Text style={[s.btnText, small && { fontSize: 17 }, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export const ui = StyleSheet.create({
  divider: { height: StyleSheet.hairlineWidth * 2, backgroundColor: colors.border },
});

const s = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 22,
    marginHorizontal: 16,
    marginBottom: 16,
  },
  cardLabel: { fontSize: 17, fontWeight: '600', color: colors.sub, marginBottom: 6 },
  section: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.sub,
    marginHorizontal: 32,
    marginBottom: 8,
    marginTop: 4,
  },
  pill: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
  },
  pillSmall: { paddingHorizontal: 10, paddingVertical: 4 },
  pillDot: { width: 9, height: 9, borderRadius: 5 },
  pillText: { fontSize: 16, fontWeight: '700' },
  btn: { borderRadius: 999, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  btnFull: { flex: 1, height: 54 },
  btnSmall: { paddingHorizontal: 20, height: 46 },
  btnText: { fontSize: 18, fontWeight: '700' },
});
