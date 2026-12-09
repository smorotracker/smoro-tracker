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
  pending?: boolean; // auto-saved, waiting for Codie to Keep or Delete
  address?: string;
  detail?: string; // full name from Apple Maps, e.g. "Haymans Electrical Capalaba"
};

export type RowKind = 'home' | 'shed' | 'wholesaler' | 'job' | 'transit';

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
  address?: string;
  lat?: number;
  lon?: number;
};

export type Source = 'auto' | 'codie';

/** Every time keeps the auto value and the final value. */
export type Field<T> = {
  auto: T;
  final: T;
  source: Source;
  editedAt?: number;
};

export type Override<T> = {
  value: T;
  autoAtEdit: T; // what auto was when Codie changed it
  at: number;
};

export type Overrides = {
  start?: Override<number>;
  finish?: Override<number>;
  lunchMins?: Override<number>;
  jobLabels?: Record<string, Override<number>>; // row id -> job number
  startFrom?: string; // id of the early stop Codie picked with "Start here"
};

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
  earlyStarts?: EarlyStart[];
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
  homeLate: boolean; // got home over an hour after leaving site: check the finish
};

/** A short morning stop before clock-on that might be the real start. */
export type EarlyStart = {
  id: string;
  arrive: number;
  minutes: number;
  lat: number;
  lon: number;
  key: string; // for the food / fuel check cache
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
  earlyStarts: EarlyStart[]; // "Start earlier?" offers, time order
  startPicked?: boolean; // Codie tapped "Start here" (show the Undo card)
  skipped: string[]; // what recalculation would have changed on Codie's fields
};
