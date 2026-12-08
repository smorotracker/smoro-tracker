import type { SavedPlace } from './types';

/**
 * Every number the rules use lives here, so each user can set their own.
 * Defaults are codie's values from CONTEXT.md (8 Dec 2026).
 */
export interface Settings {
  /** Rule 1: a stay this long or longer is a work stay / job. */
  minJobMinutes: number;
  /** Rule 1: clock-on window, minutes after local midnight. */
  clockOnFrom: number;
  clockOnUntil: number;
  /** Rule 1: short visits to the same site join if the gap is this or less. */
  joinGapMinutes: number;
  /** Rule 3: home before this (minutes after midnight) asks instead of clocking off. */
  earlyHomeCutoff: number;
  /** Rule 5: unpaid lunch, applied once to days of at least lunchAfterMinutes. */
  lunchMinutes: number;
  lunchAfterMinutes: number;
  /** Rule 10: overtime starts after this many paid minutes in a day. */
  ordinaryDayMinutes: number;
  /** Rule 10: pay rates, dollars per hour. */
  ordinaryRate: number;
  overtimeRate: number;
  /** Rule 10: 0 = Sunday … 4 = Thursday. */
  payWeekStartsOn: number;
  /** Metres: pings this close together are the same spot. */
  stayRadius: number;
  /** A gap this long between last-inside and first-outside makes the leave time an estimate. */
  estimateGapMinutes: number;
  /** Average drive speed used to back-date a leave time (rule 2). */
  driveSpeedKmh: number;
  places: SavedPlace[];
}

export const defaultSettings: Settings = {
  minJobMinutes: 30,
  clockOnFrom: 5 * 60,
  clockOnUntil: 12 * 60,
  joinGapMinutes: 20,
  earlyHomeCutoff: 15 * 60,
  lunchMinutes: 30,
  lunchAfterMinutes: 5 * 60,
  ordinaryDayMinutes: 7.6 * 60,
  ordinaryRate: 17.97,
  overtimeRate: 26.955,
  payWeekStartsOn: 4,
  stayRadius: 150,
  estimateGapMinutes: 10,
  driveSpeedKmh: 40,
  // No addresses are stored in the repo. Places are added on the phone.
  places: [],
};
