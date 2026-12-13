import type { BreakEntry } from './breaks';
export type PingKind = 'gps' | 'enter' | 'exit';

/** One location reading. t = epoch ms. */
export type Ping = {
  t: number;
  lat: number;
  lon: number;
  acc?: number;
  kind?: PingKind; // default 'gps'. enter/exit come from geofences.
  region?: string; // geofence id for enter/exit
};

export type PlaceKind = 'home' | 'shed' | 'wholesaler';

export type Place = {
  id: string;
  name: string;
  kind: PlaceKind;
  lat: number;
  lon: number;
  radius: number; // metres
};

export type RowKind = 'home' | 'shed' | 'wholesaler' | 'job' | 'break' | 'transit';

export type RouteRow = {
  id: string;
  kind: RowKind;
  label: string; // "1st job", "Shed", "L&H", "Transit"
  pin?: string; // map pin text
  arrive?: number;
  leave?: number; // undefined = still there
  minutes: number; // time spent (or driving time for transit)
  leaveEstimated?: boolean;
  jobNumber?: number;
  labelEdited?: boolean;
  breakWhen?: 'in' | 'out'; // a possible break: inside or outside your usual break time
  breakState?: 'auto' | 'yes' | 'ask'; // logged by Smoro, you said Yes, or waiting for an answer
  lat?: number;
  lon?: number;
};

export type Source = 'auto' | 'you'; // 'you' = changed by the person

/** Every time keeps the auto value and the final value. */
export type Field<T> = {
  auto: T;
  final: T;
  source: Source;
  editedAt?: number;
};

export type Override<T> = {
  value: T;
  autoAtEdit: T; // what auto was when the person changed it
  at: number;
};

export type Overrides = {
  start?: Override<number>;
  finish?: Override<number>;
  lunchMins?: Override<number>;
  jobLabels?: Record<string, Override<number>>; // row id -> job number
  open?: { at: number }; // clocked on by hand and not clocked off yet: the shift stays open whatever GPS sees
  breaks?: { start: number; end?: number }[]; // breaks started by hand (button, Siri, Action Button)
  breakAnswers?: Record<string, 'yes' | 'no'>; // "Were you on break?" / "Not a break", by row id
  addedStops?: AddedStop[]; // stops added by holding on the map (codie, 13 Dec 2026)
};

/** A stop the person added by hand: the day is worked out as if GPS saw them there. */
export type AddedStop = { lat: number; lon: number; arrive: number; leave: number };

export type DayOffNote = 'Sick' | 'RDO' | 'Holiday' | 'Other';

export type DayOff = {
  note: DayOffNote;
  half: boolean; // half day: keep the morning
  at: number; // when it was set (half day cut-off)
};

/** Snapshot taken when a day closes. Never recalculated after this. */
export type FrozenDay = {
  rows: RouteRow[];
  path: PathPoint[];
  startAuto: number | null;
  finishAuto: number | null;
  finishEstimated: boolean;
  closedAt: number;
};

export type PathPoint = [lat: number, lon: number, t: number];

export type DayStatus =
  | 'none' // nothing worked
  | 'open' // clocked on, not finished
  | 'finished' // finish found, waiting for the closer to lock it
  | 'closed' // locked
  | 'dayoff';

export type Shift = {
  start: Field<number>;
  finish: Field<number | null>;
  lunchMins: Field<number>;
  finishEstimated: boolean;
};

export type DayResult = {
  day: string;
  status: DayStatus;
  rows: RouteRow[]; // time order (UI shows latest on top)
  path: PathPoint[];
  shift: Shift | null;
  paidMins: number;
  ordinaryMins: number;
  overtimeMins: number;
  pay: number;
  closeable: boolean; // ready to lock now
  askEarlyHome: boolean; // home before 3pm: ask once
  dayOff?: DayOff;
  holiday?: string;
  skipped: string[]; // what recalculation would have changed on the person's edited fields
  clockedOn?: boolean; // clocked on by hand, still on
  leftWhileOn?: number; // GPS saw them leave work while still clocked on (for the reminder)
  note?: string; // the person's own words about the day (logbook). Never used by the rules.
  breaks: BreakEntry[]; // breaks Smoro knows about (spotted stops and ones you started)
  breakAsks: RouteRow[]; // stops waiting for "Were you on break?"
  onBreak?: BreakEntry; // a hand break still going
  addedStops?: AddedStop[]; // stops added by holding on the map
};
