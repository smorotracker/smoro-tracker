import { useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Logo } from '../components/Logo';
import { Card, Pill, SectionTitle } from '../components/ui';
import { RATE_ORDINARY, RATE_OVERTIME, savedPlaces } from '../data';
import { colors } from '../theme';

export function SettingsScreen() {
  const [holidays, setHolidays] = useState(true);

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
      <View style={s.header}>
        <Text style={s.h1}>Settings</Text>
      </View>

      <Card style={s.brand}>
        <Logo size={56} />
        <View>
          <Text style={s.brandName}>Smoro</Text>
          <Text style={s.small}>Work hours tracker</Text>
        </View>
      </Card>

      <SectionTitle>Tracking</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <Row label="Location" right={<Pill text="● On" tone="green" />} />
        <Row label="Last ping" value="1 min ago" last />
      </Card>

      <SectionTitle>Pay</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <Row label="Ordinary" value={`$${RATE_ORDINARY.toFixed(2)}/h`} />
        <Row label="Overtime" value={`$${RATE_OVERTIME.toFixed(3)}/h`} />
        <Row label="Overtime after" value="7.6 h a day" />
        <Row label="Pay week" value="Thu – Wed" last />
      </Card>

      <SectionTitle>Calendar</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <Row
          label="QLD public holidays"
          right={<Switch value={holidays} onValueChange={setHolidays} trackColor={{ true: colors.orange, false: colors.line }} />}
          last
        />
      </Card>

      <SectionTitle>Saved places</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {savedPlaces.map((p, i) => (
          <Row key={p.name} label={p.name} value={p.kind} last={i === savedPlaces.length - 1} />
        ))}
      </Card>

      <Text style={s.foot}>Demo build · no real data</Text>
    </ScrollView>
  );
}

function Row({ label, value, right, last }: { label: string; value?: string; right?: React.ReactNode; last?: boolean }) {
  return (
    <View style={[s.row, !last && s.divider]}>
      <Text style={s.label}>{label}</Text>
      {right ?? <Text style={s.value}>{value}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 14 },
  h1: { fontSize: 34, fontWeight: '800', color: colors.text },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  brandName: { fontSize: 24, fontWeight: '900', color: colors.text },
  small: { fontSize: 14, color: colors.sub },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 50 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.silver },
  label: { fontSize: 17, color: colors.text, fontWeight: '600' },
  value: { fontSize: 17, color: colors.sub },
  foot: { fontSize: 13, color: colors.sub, textAlign: 'center', marginTop: 8 },
});
