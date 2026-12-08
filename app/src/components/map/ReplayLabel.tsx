import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fmtMins, fmtTime } from '../../engine/time';
import { RouteRow } from '../../engine/types';
import { colors } from '../../theme';

export function ReplayLabel({ row }: { row: RouteRow }) {
  return (
    <View style={s.label}>
      <Text style={s.title}>{row.label}</Text>
      <Text style={s.sub}>
        {row.arrive !== undefined ? fmtTime(row.arrive) : ''}
        {row.minutes ? ` · ${fmtMins(row.minutes)}` : ''}
      </Text>
    </View>
  );
}

export function ReplayButton({ playing, onPress, disabled }: { playing: boolean; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={playing ? 'Close replay' : 'Replay day'}
      style={[s.fab, playing && { backgroundColor: '#fff' }, disabled && { opacity: 0.3 }]}
    >
      <Text style={[s.fabText, playing && { color: colors.black }]}>{playing ? '✕' : '▶'}</Text>
    </Pressable>
  );
}

export const mapStyles = StyleSheet.create({
  card: { marginHorizontal: 16, marginBottom: 14, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.mapLand },
  empty: { height: 120, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: colors.sub, fontSize: 15 },
});

const s = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  fabText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  label: {
    position: 'absolute',
    left: 12,
    top: 12,
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  title: { fontSize: 16, fontWeight: '800', color: colors.text },
  sub: { fontSize: 14, color: colors.sub, marginTop: 2 },
});
