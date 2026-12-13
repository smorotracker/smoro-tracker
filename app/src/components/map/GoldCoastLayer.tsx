// Preview-only Gold Coast basemap (rough), drawn in SVG. The iPhone shows real Esri tiles instead.
// Shared by the day map card (MapCard.tsx) and the full-screen Workday map (WorkdayMap.tsx).
import { G, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { colors } from '../../theme';
import { BROADWATER, localStreets, OCEAN, RIVERS, ROADS, SUBURBS } from './goldCoast';

export const MAP_FONT = 'Helvetica, Arial, sans-serif';
export const WATER = '#CFD8DE';
export const M_PER_DEG = 111320;

/** Camera: centre in world units (x = lon·cos(lat0), y = -lat) and pixels per world unit. */
export type Cam = { x: number; y: number; s: number };
export type Box = { x: number; y: number; w: number; h: number };

/** Screen x/y of a lat/lon for a camera on a W×H view. */
export function projector(cam: Cam, k: number, W: number, H: number) {
  return (p: { lat: number; lon: number }) => ({ x: W / 2 + (p.lon * k - cam.x) * cam.s, y: H / 2 + (-p.lat - cam.y) * cam.s });
}

/** Lat/lon under a screen point (the opposite of projector). */
export function unproject(cam: Cam, k: number, W: number, H: number, x: number, y: number) {
  return { lat: -((y - H / 2) / cam.s + cam.y), lon: ((x - W / 2) / cam.s + cam.x) / k };
}

/** Width of the view in km. */
export const viewKm = (cam: Cam, W: number) => (W / cam.s) * (M_PER_DEG / 1000);

/** Land, water, roads, close-up streets and suburb names. Suburb names skip anything in `busy`. */
export function GoldCoastLayer({ cam, k, W, H, busy }: { cam: Cam; k: number; W: number; H: number; busy: Box[] }) {
  const project = projector(cam, k, W, H);
  const pt = (q: [number, number]) => project({ lat: q[0], lon: q[1] });
  const line = (pts: [number, number][]) => pts.map((q) => { const p = pt(q); return `${p.x},${p.y}`; }).join(' ');
  // Close up, show made-up local streets so a stop doesn't sit on a blank page.
  const km = viewKm(cam, W);
  const streetFade = Math.max(0, Math.min(1, (6 - km) / 3));
  const streets =
    streetFade > 0
      ? localStreets(-(cam.y + H / 2 / cam.s), -(cam.y - H / 2 / cam.s), (cam.x - W / 2 / cam.s) / k, (cam.x + W / 2 / cam.s) / k)
      : [];
  const suburbs = SUBURBS.map((sb) => ({ ...sb, ...project(sb) })).filter((sb) => {
    const w = sb.name.length * (sb.big ? 6.6 : 6) + 4;
    const b = { x: sb.x - w / 2, y: sb.y - 8, w, h: 14 };
    if (b.x < 2 || b.x + b.w > W - 2 || b.y < 2 || b.y + b.h > H - 2) return false;
    return !busy.some((o) => b.x < o.x + o.w && o.x < b.x + b.w && b.y < o.y + o.h && o.y < b.y + b.h);
  });
  return (
    <G>
      <Rect x="0" y="0" width={W} height={H} fill={colors.mapLand} />
      <Polygon points={line(OCEAN)} fill={WATER} />
      <Polygon points={line(BROADWATER)} fill={WATER} />
      {RIVERS.map((r, i) => (
        <Polyline key={`r${i}`} points={line(r)} fill="none" stroke={WATER} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
      ))}
      {streets.length > 0 && (
        <G opacity={streetFade}>
          {streets.map((seg, i) => (
            <Polyline key={`st${i}`} points={line(seg)} fill="none" stroke="#FAFAFA" strokeWidth={2} strokeLinecap="round" />
          ))}
        </G>
      )}
      {ROADS.map((r, i) => (
        <Polyline key={`rc${i}`} points={line(r.pts)} fill="none" stroke="#D9D9D9" strokeWidth={r.kind === 'motorway' ? 6.5 : 4.5} strokeLinejoin="round" strokeLinecap="round" />
      ))}
      {ROADS.map((r, i) => (
        <Polyline key={`rf${i}`} points={line(r.pts)} fill="none" stroke="#FFFFFF" strokeWidth={r.kind === 'motorway' ? 4.5 : 2.5} strokeLinejoin="round" strokeLinecap="round" />
      ))}
      {suburbs.map((sb) => (
        <SvgText key={sb.name} x={sb.x} y={sb.y + 4} fontSize={sb.big ? 11 : 10} fontWeight={sb.big ? '600' : '400'} fontFamily={MAP_FONT} textAnchor="middle" fill="#8E949A" letterSpacing={0.3}>
          {sb.name}
        </SvgText>
      ))}
    </G>
  );
}
