import Svg, { Rect, Text as SvgText, ClipPath, Defs, G } from 'react-native-svg';
import { colors } from '../theme';

// Bold black S on hi-vis orange with silver reflective stripes.
export function Logo({ size = 36 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <ClipPath id="r">
          <Rect x="0" y="0" width="100" height="100" rx="22" />
        </ClipPath>
      </Defs>
      <G clipPath="url(#r)">
        <Rect x="0" y="0" width="100" height="100" fill={colors.brandOrange} />
        <Rect x="0" y="30" width="100" height="9" fill={colors.brandSilver} />
        <Rect x="0" y="62" width="100" height="9" fill={colors.brandSilver} />
      </G>
      <SvgText
        x="50"
        y="78"
        fontSize="78"
        fontWeight="900"
        textAnchor="middle"
        fill="#111111"
        fontFamily="Arial Black, Helvetica, Arial, sans-serif"
      >
        S
      </SvgText>
    </Svg>
  );
}
