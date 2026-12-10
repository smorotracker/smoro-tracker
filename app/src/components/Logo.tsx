import Svg, { Rect, Text as SvgText, ClipPath, Defs, G } from 'react-native-svg';
import { colors } from '../theme';

// Navy tile, light-blue S, slate reflective stripes (codie picked navy, 10 Dec 2026).
// Matches assets/icon.png. A thin edge keeps it visible on the navy app background.
export function Logo({ size = 36 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <ClipPath id="r">
          <Rect x="0" y="0" width="100" height="100" rx="22" />
        </ClipPath>
      </Defs>
      <G clipPath="url(#r)">
        <Rect x="0" y="0" width="100" height="100" fill={colors.bg} />
        <Rect x="0" y="30" width="100" height="9" fill="#26394B" />
        <Rect x="0" y="62" width="100" height="9" fill="#26394B" />
      </G>
      <Rect x="1" y="1" width="98" height="98" rx="21" fill="none" stroke={colors.line} strokeWidth="2" />
      <SvgText
        x="50"
        y="78"
        fontSize="78"
        fontWeight="900"
        textAnchor="middle"
        fill={colors.orange}
        fontFamily="Arial Black, Helvetica, Arial, sans-serif"
      >
        S
      </SvgText>
    </Svg>
  );
}
