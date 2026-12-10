import { fmtHours } from '../engine/workWeek';
import { Feather } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { WeekSummary } from '../engine/week';
import { colors, hm, radius } from '../theme';
import { rateSet } from '../engine/rates';

// "This week" at a glance: hours so far, a bar for each day Thu–Wed, and what still needs checking.

const BAR_MAX_MINS = 10 * 60; // a 10 hour day fills the bar

export function WeekBars({ w, onDay }: { w: WeekSummary; onDay?: (day: string) => void }) {
  return (
    <View style={s.bars}>
      {w.days.map((d) => {
        const h = Math.min(1, d.mins / BAR_MAX_MINS);
        const fill = d.needsCheck ? colors.amber : colors.orange;
        return (
          <Pressable
            key={d.day}
            style={s.barCol}
            disabled={!onDay || d.future}
            onPress={() => onDay?.(d.day)}
            accessibilityLabel={`${d.label}: ${d.mins ? hm(d.mins) : d.off ?? 'no work'}`}
          >
            <Text style={s.barHours} numberOfLines={1}>
              {d.mins ? (d.mins / 60).toFixed(1) : d.off ? d.off.slice(0, 4) : ''}
            </Text>
            <View style={[s.barTrack, d.today && s.barToday]}>
              <View style={[s.barFill, { height: `${h * 100}%`, backgroundColor: fill }]} />
            </View>
            <Text style={[s.barDay, d.today && { color: colors.orange }, d.future && { opacity: 0.5 }]}>{d.label[0]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function WeekCard({ w, onOpen, title = 'This week', onDay }: { w: WeekSummary; onOpen?: () => void; title?: string; onDay?: (day: string) => void }) {
  const pct = Math.min(1, w.paidMins / w.targetMins);
  return (
    <Pressable style={({ pressed }) => [s.card, pressed && onOpen && { opacity: 0.85 }]} onPress={onOpen} disabled={!onOpen} accessibilityRole="button">
      <View style={s.head}>
        <Text style={s.label}>{title}</Text>
        {onOpen && <Feather name="chevron-right" size={22} color={colors.sub} />}
      </View>
      <View style={s.totals}>
        <Text style={s.big} maxFontSizeMultiplier={1.2} adjustsFontSizeToFit numberOfLines={1}>{hm(w.paidMins)}</Text>
        <Text style={s.of}>of {fmtHours(w.targetMins)}</Text>
      </View>
      <View style={s.progress}>
        <View style={[s.progressFill, { width: `${pct * 100}%` }]} />
      </View>
      <Text style={s.sub}>
        {w.leftMins > 0 ? `${hm(w.leftMins)} to go` : w.overtimeMins > 0 ? `Full week + ${hm(w.overtimeMins)} overtime` : 'Full week done'}
        {rateSet() ? `  ·  $${Math.round(w.pay).toLocaleString('en-AU')} est.` : ''}
      </Text>
      <WeekBars w={w} onDay={onDay} />
      {w.needsCheck > 0 && (
        <View style={s.check}>
          <Feather name="alert-circle" size={18} color={colors.amber} />
          <Text style={s.checkText}>
            {w.needsCheck} day{w.needsCheck === 1 ? '' : 's'} to check
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 22, marginHorizontal: 16, marginBottom: 16, borderWidth: 1, borderColor: colors.line },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: 17, fontWeight: '600', color: colors.sub },
  totals: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 4 },
  big: { fontSize: 40, fontWeight: '900', color: colors.text, letterSpacing: -0.5 },
  of: { fontSize: 19, fontWeight: '700', color: colors.sub },
  progress: { height: 8, borderRadius: 4, backgroundColor: colors.pill, marginTop: 12, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4, backgroundColor: colors.orange },
  sub: { fontSize: 16, color: colors.sub, marginTop: 10 },
  bars: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 20, gap: 6 },
  barCol: { flex: 1, alignItems: 'center', gap: 6 },
  barHours: { fontSize: 12, fontWeight: '700', color: colors.sub, height: 16 },
  barTrack: { width: '70%', maxWidth: 28, height: 72, borderRadius: 8, backgroundColor: colors.pill, justifyContent: 'flex-end', overflow: 'hidden' },
  barToday: { borderWidth: 1.5, borderColor: colors.orange },
  barFill: { width: '100%', borderRadius: 8 },
  barDay: { fontSize: 14, fontWeight: '800', color: colors.sub },
  check: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16, backgroundColor: colors.amberSoft, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10 },
  checkText: { color: colors.amber, fontSize: 16, fontWeight: '700' },
});
