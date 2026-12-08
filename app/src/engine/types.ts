// Core data types for the Smoro day engine.
// All timestamps are epoch milliseconds (UTC). Local times are Australia/Brisbane.

/**
 * ping: a location fix. enter/exit: a geofence on a saved place.
 * arrive/leave: an iOS visit (exact arrive and leave times at any spot).
 */
export type EventKind = 'ping' | 'enter' | 'exit' | 'arrive' | 'leave';

/** One raw location event. The engine never edits these; it only reads them. */
export interface LocationEvent {
  t: number;
  lat: number;
  lon: number;
  kind: EventKind;
  /** For geofence enter/exit: the saved place it belongs to. */
  placeId?: string;
}

export type PlaceKind = 'home' | 'shed' | 'wholesaler' | 'saved';

export interface SavedPlace {
  id: string;
  name: string;
  kind: PlaceKind;
  lat: number;
  lon: number;
  /** Metres. Wholesalers default to ~60 m (rule 8). */
  radius: number;
}

/** A period the phone stayed in one spot. */
export interface Stay {
  lat: number;
  lon: number;
  arrive: number;
  /** Last event seen inside the stay. */
  lastInside: number;
  /** First event seen outside, or null if still there. */
  firstOutside: number | null;
  /** Best estimate of when he left. null while still there. */
  depart: number | null;
  /** true when depart is a guess (a long gap between last inside and first outside). */
  departEstimated: boolean;
  place?: SavedPlace;
}

export type StayRole = 'home' | 'shed' | 'wholesaler' | 'saved' | 'job' | 'transit';

export interface RouteRow {
  role: StayRole;
  label: string;
  arrive: number;
  depart: number | null;
  jobNumber?: number;
  /** Counts as work time (rules 6, 7, 8). */
  isWork: boolean;
  lat: number;
  lon: number;
  /** Transit rows bunch several small stops (rule 11). */
  stops?: number;
}

/** Where a value came from (feature 2): the engine may only change 'auto' values. */
export type Source = 'auto' | 'codie';

export interface TimeField {
  auto: number | null;
  final: number | null;
  source: Source;
}

export type DayStatus =
  | 'noWork' // nothing that counts as work yet
  | 'open' // clocked on, not clocked off
  | 'askEarlyFinish' // home before 3pm: ask once, don't clock off (rule 3)
  | 'closed' // clocked off; never reopens (rule 4)
  | 'dayOff';

export type DayOffNote = 'Sick' | 'RDO' | 'Holiday' | 'Other';

export interface DayOff {
  note: DayOffNote;
  /** When pressed with an open shift, the morning is kept: shift ends here. */
  halfDayAt?: number;
}

export interface DayOverrides {
  start?: number;
  finish?: number;
  /** Minutes of unpaid lunch. His edit always wins (rule 5). */
  lunchMinutes?: number;
  /** Hand-set job numbers by stay arrival time. Auto numbering skips these (rule 6). */
  jobNumbers?: Record<number, number>;
}

export interface DayResult {
  date: string; // YYYY-MM-DD, Brisbane
  status: DayStatus;
  start: TimeField;
  finish: TimeField;
  lunchMinutes: { auto: number; final: number; source: Source };
  needsVerifying: boolean;
  workedMinutes: number;
  paidMinutes: number;
  ordinaryMinutes: number;
  overtimeMinutes: number;
  route: RouteRow[];
  dayOff?: DayOff;
}
