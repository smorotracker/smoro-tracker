import { Feather } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fmtMins, fmtTime } from '../../engine/time';
import { RouteRow } from '../../engine/types';
import { clock, colors } from '../../theme';

export function ReplayLabel({ row }: { row: RouteRow }) {
  return (
    <View style={s.label}>
      <Text style={s.title}>{row.label}</Text>
      <Text style={s.sub}>
        {row.arrive !== undefined ? clock(fmtTime(row.arrive)) : ''}
        {row.minutes ? ` · ${fmtMins(row.minutes)}` : ''}
      </Text>
    </View>
  );
}

/** Dark pill, top right: "▷ Replay", or "✕ Close" while playing. */
export function ReplayButton({ playing, onPress, disabled }: { playing: boolean; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={playing ? 'Close replay' : 'Replay day'}
      style={[s.fab, disabled && { opacity: 0.3 }]}
    >
      <Feather name={playing ? 'x' : 'play'} size={22} color="#fff" />
      <Text style={s.fabText}>{playing ? 'Close' : 'Replay'}</Text>
    </Pressable>
  );
}

export const mapStyles = StyleSheet.create({
  card: { borderRadius: 24, overflow: 'hidden', backgroundColor: colors.mapLand },
  empty: { height: 120, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: '#6B6B70', fontSize: 15 },
  pinJob: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.orange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinJobText: { color: '#0A0F15', fontWeight: '800', fontSize: 16 },
  pinPlace: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pinDot: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#fff', borderWidth: 2, borderColor: '#D0D4D8' },
  pinLabel: { color: '#3E5468', fontWeight: '600', fontSize: 15 },
});

const s = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 12,
    top: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 30,
    backgroundColor: colors.black,
  },
  fabText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  label: {
    position: 'absolute',
    left: 12,
    bottom: 12,
    backgroundColor: colors.card,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  sub: { fontSize: 15, color: colors.sub, marginTop: 2 },
});
