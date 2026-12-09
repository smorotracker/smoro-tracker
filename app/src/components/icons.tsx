import Svg, { Circle, Line, Path, Polygon, Rect } from 'react-native-svg';

// Simple line icons drawn in SVG (same on iPhone and web).
type P = { size?: number; color: string };
const stroke = (color: string) => ({ stroke: color, strokeWidth: 2, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const });

export const BriefcaseIcon = ({ size = 26, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Rect x="3" y="7" width="18" height="13" rx="2" {...stroke(color)} />
    <Path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M9 7v13M15 7v13" {...stroke(color)} />
  </Svg>
);

export const CalendarIcon = ({ size = 26, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Rect x="3" y="5" width="18" height="16" rx="2" {...stroke(color)} />
    <Path d="M3 10h18M8 3v4M16 3v4" {...stroke(color)} />
    <Path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01M16 17.5h.01" {...stroke(color)} strokeWidth={2.4} />
  </Svg>
);

export const GearIcon = ({ size = 26, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Circle cx="12" cy="12" r="3" {...stroke(color)} />
    <Path
      d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"
      {...stroke(color)}
    />
  </Svg>
);

export const PencilIcon = ({ size = 22, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M17 3a2.8 2.8 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" {...stroke(color)} />
  </Svg>
);

export const PlayIcon = ({ size = 20, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Polygon points="6 3 20 12 6 21 6 3" {...stroke(color)} />
  </Svg>
);

export const ChevronDown = ({ size = 20, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M6 9l6 6 6-6" {...stroke(color)} />
  </Svg>
);

export const ChevronUp = ({ size = 20, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M6 15l6-6 6 6" {...stroke(color)} />
  </Svg>
);

export const ChevronRight = ({ size = 20, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M9 6l6 6-6 6" {...stroke(color)} />
  </Svg>
);

export const CloseIcon = ({ size = 18, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Line x1="6" y1="6" x2="18" y2="18" {...stroke(color)} strokeWidth={2.6} />
    <Line x1="18" y1="6" x2="6" y2="18" {...stroke(color)} strokeWidth={2.6} />
  </Svg>
);

export const PiggyIcon = ({ size = 26, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      d="M19 9.5c-.6-2.6-3.3-4.5-6.8-4.5C8.1 5 5 7.6 5 11c0 1.8.9 3.4 2.3 4.5V19h3v-2h3.4v2h3v-3.4c.9-.6 1.6-1.4 2-2.3H21v-3.8h-2z"
      {...stroke(color)}
    />
    <Path d="M5 11H3.5M15.5 9.5h.01M10 5.4V4" {...stroke(color)} />
  </Svg>
);

export const PlusIcon = ({ size = 22, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M12 5v14M5 12h14" {...stroke(color)} />
  </Svg>
);

export const TrashIcon = ({ size = 20, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v5M14 11v5" {...stroke(color)} />
  </Svg>
);

export const CheckIcon = ({ size = 18, color }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M5 12.5l4.5 4.5L19 7" {...stroke(color)} strokeWidth={3} />
  </Svg>
);
