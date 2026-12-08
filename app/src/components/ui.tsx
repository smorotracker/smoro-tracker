import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors, radius } from '../theme';

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text style={s.section}>{children}</Text>;
}

export function Pill({ text, tone = 'orange' }: { text: string; tone?: 'orange' | 'green' | 'amber' | 'grey' }) {
  const map = {
    orange: [colors.orangeSoft, colors.orange],
    green: [colors.greenSoft, colors.green],
    amber: [colors.amberSoft, colors.amber],
    grey: [colors.line, colors.sub],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[s.pill, { backgroundColor: bg }]}>
      <Text style={[s.pillText, { color: fg }]}>{text}</Text>
    </View>
  );
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  style,
}: {
  title: string;
  onPress?: () => void;
  kind?: 'primary' | 'secondary';
  style?: ViewStyle;
}) {
  const primary = kind === 'primary';
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: primary ? colors.orange : colors.card, opacity: pressed ? 0.7 : 1 },
        !primary && { borderWidth: 1.5, borderColor: colors.line },
        style,
      ]}
    >
      <Text style={[s.btnText, { color: primary ? colors.bg : colors.text }]}>{title}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 14,
  },
  section: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.sub,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginHorizontal: 32,
    marginBottom: 6,
    marginTop: 4,
  },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { fontSize: 13, fontWeight: '700' },
  btn: { flex: 1, height: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 18, fontWeight: '800' },
});
