// Shared by the full-screen Workday map on iPhone (WorkdayMap.native.tsx) and in the preview (WorkdayMap.tsx).
import { StyleSheet } from 'react-native';
import { RouteRow } from '../../engine/types';
import { Trip, useReplay } from './shared';

/** Names pop up once the map shows less than this many km across (codie, 13 Dec 2026). */
export const LABELS_UNDER_KM = 4.5;

export type LatLon = { lat: number; lon: number };

export type WorkdayMapProps = {
  rows: RouteRow[];
  trips: Trip[];
  replay: ReturnType<typeof useReplay>;
  topInset: number; // room for the header over the map
  bottomInset: number; // how much of the map the sheet covers now
  pin: LatLon | null; // pin dropped by holding on the map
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
