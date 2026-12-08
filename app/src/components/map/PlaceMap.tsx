// Web preview: drawn stand-in. iPhone uses PlaceMap.native.tsx (Apple Maps).
import { View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { Place } from '../../engine/types';
import { colors } from '../../theme';

export function PlaceMap({ place: _place }: { place: Place }) {
  const W = 340;
  const H = 180;
  return (
    <View style={{ borderRadius: 14, overflow: 'hidden', backgroundColor: colors.mapLand }}>
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        <Rect x="0" y="0" width={W} height={H} fill={colors.mapLand} />
        <Line x1="0" y1="120" x2={W} y2="70" stroke="#fff" strokeWidth={10} />
        <Line x1="110" y1="0" x2="150" y2={H} stroke="#fff" strokeWidth={7} />
        <Line x1="230" y1="0" x2="260" y2={H} stroke="#fff" strokeWidth={5} />
        <Circle cx={W / 2} cy={H / 2} r={44} fill={colors.orange} opacity={0.15} stroke={colors.orange} strokeWidth={1.5} />
        <Circle cx={W / 2} cy={H / 2} r={10} fill={colors.black} stroke="#fff" strokeWidth={3} />
      </Svg>
    </View>
  );
}
