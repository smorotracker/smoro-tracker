import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fmtMins, fmtTime } from '../../engine/time';
import { RouteRow } from '../../engine/types';
import { colors } from '../../theme';
import { CloseIcon, PlayIcon } from '../icons';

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

/** Black "▶ Replay" pill, top right of the map. */
export function ReplayButton({ playing, onPress, disabled }: { playing: boolean; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={playing ? 'Close replay' : 'Replay day'}
      style={({ pressed }) => [s.btn, (disabled || pressed) && { opacity: disabled ? 0.35 : 0.8 }]}
    >
      {playing ? <CloseIcon color={colors.text} /> : <PlayIcon color={colors.text} />}
      <Text style={s.btnText}>{playing ? 'Close' : 'Replay'}</Text>
    </Pressable>
  );
}

export const mapStyles = StyleSheet.create({
  card: { borderRadius: 24, overflow: 'hidden', backgroundColor: colors.mapLand, marginTop: 18 },
  empty: { height: 120, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.raised },
  emptyText: { color: colors.sub, fontSize: 16 },
});

const s = StyleSheet.create({
  btn: {
    position: 'absolute',
    right: 12,
    top: 12,
    height: 46,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: colors.replayBtn,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  btnText: { color: colors.text, fontSize: 18, fontWeight: '700' },
  label: {
    position: 'absolute',
    left: 12,
    bottom: 12,
    backgroundColor: colors.card,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  sub: { fontSize: 14, color: colors.sub, marginTop: 2 },
});
