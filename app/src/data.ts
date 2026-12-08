// Demo data only. Nothing here is real or live.

export const RATE_ORDINARY = 17.97;
export const RATE_OVERTIME = 26.955;
export const OT_AFTER_HOURS = 7.6;

export type StopKind = 'home' | 'shed' | 'job' | 'wholesaler' | 'transit';

export type Stop = {
  id: string;
  kind: StopKind;
  label: string; // "1st job", "Shed", "L&H"
  arrive?: string;
  leave?: string;
  minutes: number;
  pin?: string; // map pin text
  x?: number; // map position (0-340)
  y?: number; // map position (0-210)
};

// Time order. The route list shows it reversed (latest on top).
export const todayStops: Stop[] = [
  { id: 'h', kind: 'home', label: 'Home', leave: '5:58am', minutes: 0, pin: 'H', x: 40, y: 172 },
  { id: 's', kind: 'shed', label: 'Shed', arrive: '6:12am', leave: '6:40am', minutes: 28, pin: 'S', x: 98, y: 122 },
  { id: 't1', kind: 'transit', label: 'Transit', minutes: 22 },
  { id: 'j1', kind: 'job', label: '1st job', arrive: '7:02am', leave: '10:41am', minutes: 219, pin: '1', x: 212, y: 56 },
  { id: 'w', kind: 'wholesaler', label: 'L&H', arrive: '10:55am', leave: '11:17am', minutes: 22, pin: 'L', x: 268, y: 108 },
  { id: 't2', kind: 'transit', label: 'Transit', minutes: 14 },
  { id: 'j2', kind: 'job', label: '2nd job', arrive: '11:31am', minutes: 0, pin: '2', x: 300, y: 166 },
];

export const today = {
  dateLong: 'Tuesday 8 December',
  start: '6:12am',
  finish: null as string | null,
  lunchMins: 30,
  workedMins: 7 * 60 + 18, // after lunch
};

export type Day = {
  day: string;
  date: number;
  start?: string;
  finish?: string;
  hours?: number; // paid hours after lunch
  note?: 'Sick' | 'RDO' | 'Holiday' | 'Other' | 'Public holiday';
  weekend?: boolean;
  today?: boolean;
  future?: boolean;
  edited?: boolean;
  estimate?: boolean; // finish is an estimate: needs verifying
};

export type Week = { label: string; days: Day[] };

export const weeks: Week[] = [
  {
    label: '26 Nov – 2 Dec',
    days: [
      { day: 'Thu', date: 26, start: '6:01am', finish: '2:45pm', hours: 8.23 },
      { day: 'Fri', date: 27, start: '6:15am', finish: '2:10pm', hours: 7.42 },
      { day: 'Sat', date: 28, weekend: true },
      { day: 'Sun', date: 29, weekend: true },
      { day: 'Mon', date: 30, note: 'RDO' },
      { day: 'Tue', date: 1, start: '5:52am', finish: '3:20pm', hours: 8.97 },
      { day: 'Wed', date: 2, start: '6:08am', finish: '2:55pm', hours: 8.28, edited: true },
    ],
  },
  {
    label: '3 Dec – 9 Dec',
    days: [
      { day: 'Thu', date: 3, start: '6:05am', finish: '2:50pm', hours: 8.25 },
      { day: 'Fri', date: 4, start: '6:20am', finish: '2:20pm', hours: 7.5, estimate: true },
      { day: 'Sat', date: 5, weekend: true },
      { day: 'Sun', date: 6, weekend: true },
      { day: 'Mon', date: 7, start: '6:00am', finish: '3:10pm', hours: 8.67 },
      { day: 'Tue', date: 8, start: '6:12am', hours: 7.3, today: true },
      { day: 'Wed', date: 9, future: true },
    ],
  },
  {
    label: '10 Dec – 16 Dec',
    days: [
      { day: 'Thu', date: 10, future: true },
      { day: 'Fri', date: 11, future: true },
      { day: 'Sat', date: 12, weekend: true, future: true },
      { day: 'Sun', date: 13, weekend: true, future: true },
      { day: 'Mon', date: 14, future: true },
      { day: 'Tue', date: 15, future: true },
      { day: 'Wed', date: 16, future: true },
    ],
  },
];

export const savedPlaces = [
  { name: 'Home', kind: 'Home' },
  { name: 'The Shed', kind: 'Worksite' },
  { name: 'L&H', kind: 'Wholesaler' },
  { name: 'Haymans', kind: 'Wholesaler' },
  { name: 'Ideal Electrical', kind: 'Wholesaler' },
  { name: 'CNW', kind: 'Wholesaler' },
  { name: 'Bunnings', kind: 'Wholesaler' },
  { name: 'Polyaire', kind: 'Wholesaler' },
];

export function payFor(hours: number) {
  const ord = Math.min(hours, OT_AFTER_HOURS);
  const ot = Math.max(0, hours - OT_AFTER_HOURS);
  return ord * RATE_ORDINARY + ot * RATE_OVERTIME;
}

export function fmtHM(mins: number) {
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  if (h === 0) return `${m}m`;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export const fmtH = (hours: number) => fmtHM(Math.round(hours * 60));

export const money = (n: number) => `$${n.toFixed(2)}`;
