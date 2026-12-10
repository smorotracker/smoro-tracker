import { Feather } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fmtMins, fmtTime } from '../../engine/time';
import { RouteRow } from '../../engine/types';
import { clock, colors } from '../../theme';
import { DOT, LABEL_FONT, LABEL_H, labelWidth, Side, TILE_CREDIT } from './shared';

const GAP = 6;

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

/** Dark pill, top right: "▷ Play", or "■ Stop" while playing. Nothing auto-plays. */
export function ReplayButton({ playing, onPress, disabled }: { playing: boolean; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={playing ? 'Stop replay' : 'Play replay of the day'}
      style={[s.fab, disabled && { opacity: 0.3 }]}
    >
      <Feather name={playing ? 'square' : 'play'} size={22} color="#fff" />
      <Text style={s.fabText}>{playing ? 'Stop' : 'Play'}</Text>
    </Pressable>
  );
}

/** A place pin (Home, Shed, wholesaler, saved place): white dot + name on the given side. Fixed size so the anchor is exact. */
export function PlaceLabel({ text, side }: { text: string; side: Side }) {
  const w = labelWidth(text);
  const row = side === 'right' || side === 'left';
  const dot = <View style={mapStyles.pinDot} />;
  const label = (
    <Text numberOfLines={1} style={[mapStyles.pinLabel, { width: w, textAlign: row ? (side === 'left' ? 'right' : 'left') : 'center' }]}>
      {text}
    </Text>
  );
  const first = side === 'right' || side === 'below' ? dot : label;
  const second = first === dot ? label : dot;
  return (
    <View style={{ flexDirection: row ? 'row' : 'column', alignItems: 'center', gap: GAP, ...PlaceLabel.size(text, side) }}>
      {first}
      {second}
    </View>
  );
}
PlaceLabel.size = (text: string, side: Side) => {
  const w = labelWidth(text);
  return side === 'right' || side === 'left' ? { width: DOT + GAP + w, height: Math.max(DOT, LABEL_H) } : { width: Math.max(DOT, w), height: DOT + GAP + LABEL_H };
};
/** Where the dot's centre sits in the box, so the dot lands on the place. */
PlaceLabel.anchor = (text: string, side: Side) => {
  const { width, height } = PlaceLabel.size(text, side);
  if (side === 'right') return { x: DOT / 2 / width, y: 0.5 };
  if (side === 'left') return { x: 1 - DOT / 2 / width, y: 0.5 };
  if (side === 'above') return { x: 0.5, y: 1 - DOT / 2 / height };
  return { x: 0.5, y: DOT / 2 / height };
};

/** Map data credit (Esri tiles need it). */
export function MapCredit() {
  return (
    <Text pointerEvents="none" style={s.credit} numberOfLines={1}>
      {TILE_CREDIT}
    </Text>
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
  pinLabel: { color: '#3E5468', fontWeight: '600', fontSize: LABEL_FONT, lineHeight: LABEL_H },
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
  credit: { position: 'absolute', right: 8, bottom: 4, fontSize: 9, color: 'rgba(60,60,67,0.6)' },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  sub: { fontSize: 15, color: colors.sub, marginTop: 2 },
});
