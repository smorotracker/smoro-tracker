// Shared by the full-screen Workday map on iPhone (WorkdayMap.native.tsx) and in the preview (WorkdayMap.tsx).
import { StyleSheet } from 'react-native';
import { distance } from '../../engine/geo';
import { DayResult, Place, RouteRow } from '../../engine/types';
import { Pin, pinsFor, Trip, useReplay } from './shared';

/** Names pop up once the map shows less than this many km across (codie, 13 Dec 2026). */
export const LABELS_UNDER_KM = 4.5;

export type LatLon = { lat: number; lon: number };

export type WorkdayMapProps = {
  rows: RouteRow[];
  places: Place[]; // saved places, shown as dots too
  trips: Trip[];
  replay: ReturnType<typeof useReplay>;
  topInset: number; // room for the header over the map
  bottomInset: number; // how much of the map the sheet covers now
  pin: LatLon | null; // pin dropped by holding on the map
  focus: (LatLon & { n: number }) | null; // glide here when n changes (a location was tapped)
  onHold: (p: LatLon) => void;
  onTouch: () => void; // the map was touched: the sheet drops down out of the way
};

export const mapBtn = StyleSheet.create({
  column: { position: 'absolute', left: 12, gap: 8 },
  btn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
});

export const pinColour = '#F25C54';

/** Today's stops, plus every saved place (Locations) not already on the day, as plain dots. */
export function mapPins(rows: RouteRow[], places: Place[]): Pin[] {
  const pins = pinsFor(rows);
  const extra = places
    .filter((pl) => !pins.some((p) => p.named && distance(p, pl) < 200))
    .map((pl) => ({ key: `place-${pl.id}`, text: '', label: pl.name, named: true, lat: pl.lat, lon: pl.lon }));
  return [...pins, ...extra];
}

/**
 * What the map shows (codie, 13 Dec 2026): before work or on a day off, every saved place and no stops.
 * Once the day starts, only the day's stops, until it ends. An open History day shows that day.
 */
export function mapContent(r: DayResult | null, places: Place[], pinned: boolean): { rows: RouteRow[]; places: Place[] } {
  if (pinned && r) return { rows: r.rows, places: [] };
  const running = !!r?.shift && r.status !== 'dayoff' && r.status !== 'finished' && r.status !== 'closed';
  return running && r ? { rows: r.rows, places: [] } : { rows: [], places };
}
