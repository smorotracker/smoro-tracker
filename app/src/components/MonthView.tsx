import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { addDays, MONTH_LONG } from '../engine/time';
import { FREE_HISTORY_DAYS } from './ProSheet';
import { addMonths, monthGrid } from '../engine/totals';
import { DayResult } from '../engine/types';
import { loadDay } from '../services/days';
import { useApp } from '../state/AppState';
import { colors, hm, radius } from '../theme';

// A month at a glance. Brighter square = longer day. Tap a day to open it.

const HEAD = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function MonthView({ onOpenDay, onLocked }: { onOpenDay: (d: DayResult) => void; onLocked?: () => void }) {
  const { today, settings, version, now, ready } = useApp();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [got, setGot] = useState<{ month: string; days: Record<string, DayResult> } | null>(null);
  const grid = monthGrid(month);

  useEffect(() => {
    if (!ready) return;
    let live = true;
    const keys = grid.flat().filter((d): d is string => !!d && d <= today);
    Promise.all(keys.map((d) => loadDay(settings, d, now))).then((r) => live && setGot({ month, days: Object.fromEntries(r.map((x) => [x.day, x])) }));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, settings, version, ready, today]);

  const days = got?.month === month ? got.days : null;
  const cutoff = addDays(today, -FREE_HISTORY_DAYS);
  const locked = !settings.pro && `${addMonths(month, 1)}-01` <= cutoff;
  const worked = days ? Object.values(days).filter((d) => d.shift) : [];
  const total = worked.reduce((a, d) => a + d.paidMins, 0);
  const label = `${MONTH_LONG[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;

  return (
    <View>
      <View style={s.nav}>
        <Pressable onPress={() => setMonth(addMonths(month, -1))} hitSlop={12} style={s.arrow} accessibilityLabel="Last month">
          <Text style={s.arrowText}>‹</Text>
        </Pressable>
        <View style={{ alignItems: 'center' }}>
          <Text style={s.title}>{label}</Text>
          <Text style={s.small}>{days && !locked ? `${hm(total)} · ${worked.length} days` : ' '}</Text>
        </View>
        <Pressable onPress={() => setMonth(addMonths(month, 1))} hitSlop={12} style={s.arrow} accessibilityLabel="Next month">
          <Text style={s.arrowText}>›</Text>
        </Pressable>
      </View>

      <View style={s.card}>
        <View style={s.row}>
          {HEAD.map((h, i) => (
            <Text key={i} style={s.head}>
              {h}
            </Text>
          ))}
        </View>
        {locked ? (
          <Pressable style={s.lock} onPress={onLocked} accessibilityRole="button">
            <Feather name="lock" size={26} color={colors.orange} />
            <Text style={s.lockTitle}>Older than 3 months</Text>
            <Text style={s.lockText}>Still saved on your phone. Pro shows all of your History.</Text>
          </Pressable>
        ) : !days ? (
          <ActivityIndicator style={{ marginVertical: 40 }} color={colors.orange} />
        ) : (
          grid.map((week, wi) => (
            <View key={wi} style={s.row}>
              {week.map((day, i) => {
                if (!day) return <View key={i} style={s.cell} />;
                const d = days[day];
                const mins = d?.shift ? d.paidMins : 0;
                const level = Math.min(1, mins / (9 * 60));
                const isToday = day === today;
                const check = !!d?.shift?.finishEstimated;
                return (
                  <Pressable
                    key={i}
                    style={s.cell}
                    disabled={!d || (!settings.pro && day < cutoff)}
                    onPress={() => d && onOpenDay(d)}
                    accessibilityLabel={`${Number(day.slice(8))}: ${mins ? hm(mins) : d?.dayOff?.note ?? 'no work'}`}
                  >
                    <View
                      style={[
                        s.box,
                        mins > 0 && { backgroundColor: check ? colors.amber : colors.orange, opacity: 0.35 + level * 0.65 },
                        d?.dayOff && s.off,
                        isToday && s.today,
                      ]}
                    />
                    <Text style={[s.num, mins > 0 && { color: colors.bg }, !d && { opacity: 0.35 }]}>{Number(day.slice(8))}</Text>
                    <Text style={s.hrs}>{mins ? (mins / 60).toFixed(1) : d?.dayOff ? d.dayOff.note.slice(0, 4) : ''}</Text>
                  </Pressable>
                );
              })}
            </View>
          ))
        )}
        <View style={s.key}>
          <View style={[s.keyDot, { backgroundColor: colors.orange }]} />
          <Text style={s.keyText}>Worked</Text>
          <View style={[s.keyDot, { backgroundColor: colors.amber }]} />
          <Text style={s.keyText}>To check</Text>
        </View>
      </View>
    </View>
  );
}

const CELL = 40;

const s = StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 16, marginBottom: 12 },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontSize: 36, color: colors.orange, fontWeight: '600', marginTop: -4 },
  title: { fontSize: 20, fontWeight: '800', color: colors.text },
  small: { fontSize: 14, color: colors.sub },
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 14, marginHorizontal: 16, marginBottom: 14, borderWidth: 1, borderColor: colors.line },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  head: { width: CELL, textAlign: 'center', fontSize: 13, fontWeight: '800', color: colors.sub, marginBottom: 6 },
  cell: { width: CELL, alignItems: 'center', marginBottom: 6 },
  box: { position: 'absolute', top: 0, width: 34, height: 34, borderRadius: 11, backgroundColor: colors.pill },
  off: { borderWidth: 1.5, borderColor: colors.sub, borderStyle: 'dashed' },
  today: { borderWidth: 2, borderColor: colors.text },
  num: { height: 34, lineHeight: 34, fontSize: 15, fontWeight: '800', color: colors.text },
  hrs: { fontSize: 11, fontWeight: '700', color: colors.sub, height: 14 },
  lock: { alignItems: 'center', gap: 8, paddingVertical: 36, paddingHorizontal: 20 },
  lockTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  lockText: { fontSize: 15, color: colors.sub, textAlign: 'center', lineHeight: 21 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, justifyContent: 'center' },
  keyDot: { width: 10, height: 10, borderRadius: 3, marginLeft: 8 },
  keyText: { fontSize: 13, color: colors.sub },
});
