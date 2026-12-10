import { addDays, weekday } from './time';

// State-wide public holidays for each Australian state and territory.
// Checked against Fair Work's 2027 list (fairwork.gov.au, Dec 2026).
// NOT included: regional days (Ekka, Royal Hobart Regatta and Show, Recreation Day),
// Victoria's AFL Grand Final Friday (date set each year), Tasmania's Easter Tuesday
// (public service only) and the Christmas Eve / New Year's Eve evening part-days.
// Times here are dates only. The app still runs on Brisbane time (see LAUNCH.md).

export type AuState = 'QLD' | 'NSW' | 'VIC' | 'ACT' | 'SA' | 'WA' | 'TAS' | 'NT';
export const STATES: AuState[] = ['QLD', 'NSW', 'VIC', 'ACT', 'SA', 'WA', 'TAS', 'NT'];
export const STATE_NAMES: Record<AuState, string> = {
  QLD: 'Queensland',
  NSW: 'New South Wales',
  VIC: 'Victoria',
  ACT: 'ACT',
  SA: 'South Australia',
  WA: 'Western Australia',
  TAS: 'Tasmania',
  NT: 'Northern Territory',
};

let current: AuState = 'QLD';
export function setHolidayState(s: string | undefined) {
  current = STATES.includes(s as AuState) ? (s as AuState) : 'QLD';
}
export const holidayState = () => current;

const ZONE_STATE: Record<string, AuState> = {
  Sydney: 'NSW', Broken_Hill: 'NSW', Lord_Howe: 'NSW', Melbourne: 'VIC', Brisbane: 'QLD', Lindeman: 'QLD',
  Adelaide: 'SA', Perth: 'WA', Eucla: 'WA', Hobart: 'TAS', Darwin: 'NT', Canberra: 'ACT',
};
/** Best guess at the state from the phone's time zone (QLD if unknown). Can be changed in Profile. */
export const stateForZone = (tz: string) => ZONE_STATE[tz.replace(/^Australia\//, '')] ?? 'QLD';

const pad = (n: number) => String(n).padStart(2, '0');
const key = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

/** Easter Sunday (anonymous Gregorian algorithm). */
export function easterSunday(y: number): string {
  const a = y % 19;
  const b = Math.floor(y / 100);
  const c = y % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return key(y, month, day);
}

/** The nth Monday (1 = first) of a month. */
function nthMonday(y: number, m: number, n: number): string {
  let d = key(y, m, 1);
  while (weekday(d) !== 1) d = addDays(d, 1);
  return addDays(d, 7 * (n - 1));
}

function lastMonday(y: number, m: number): string {
  let d = nthMonday(y, m, 1);
  while (Number(addDays(d, 7).slice(5, 7)) === m) d = addDays(d, 7);
  return d;
}

/** Saturday or Sunday -> next Monday. */
function mondayIfWeekend(d: string): string | null {
  const w = weekday(d);
  if (w === 6) return addDays(d, 2);
  if (w === 0) return addDays(d, 1);
  return null;
}

const cache = new Map<string, Map<string, string>>();

export function holidaysFor(y: number, state: AuState = current): Map<string, string> {
  const ck = `${state}${y}`;
  const hit = cache.get(ck);
  if (hit) return hit;
  const h = new Map<string, string>();
  const add = (d: string, name: string) => h.set(d, name);

  const ny = key(y, 1, 1);
  add(ny, "New Year's Day");
  const nySub = mondayIfWeekend(ny);
  if (nySub) add(nySub, "New Year's Day (extra)");

  const aus = key(y, 1, 26);
  add(aus, 'Australia Day');
  const ausSub = mondayIfWeekend(aus);
  if (ausSub) add(ausSub, 'Australia Day (extra)');

  const easter = easterSunday(y);
  add(addDays(easter, -2), 'Good Friday');
  if (state !== 'WA' && state !== 'TAS') add(addDays(easter, -1), 'Easter Saturday');
  if (state !== 'TAS') add(easter, 'Easter Sunday');
  add(addDays(easter, 1), 'Easter Monday');

  // Anzac Day. QLD and NT move a Sunday Anzac Day to the Monday. NSW, ACT and WA keep
  // the day and add the Monday. VIC, SA and TAS keep the day only.
  const anzac = key(y, 4, 25);
  const aw = weekday(anzac);
  if ((state === 'QLD' || state === 'NT') && aw === 0) add(addDays(anzac, 1), 'Anzac Day');
  else add(anzac, 'Anzac Day');
  if ((state === 'NSW' || state === 'ACT' || state === 'WA') && (aw === 0 || aw === 6)) {
    add(addDays(anzac, aw === 0 ? 1 : 2), 'Anzac Day (extra)');
  }

  // Labour Day and King's Birthday move around by state.
  if (state === 'QLD') add(nthMonday(y, 5, 1), 'Labour Day');
  if (state === 'NT') add(nthMonday(y, 5, 1), 'May Day');
  if (state === 'NSW' || state === 'ACT' || state === 'SA') add(nthMonday(y, 10, 1), 'Labour Day');
  if (state === 'VIC') add(nthMonday(y, 3, 2), 'Labour Day');
  if (state === 'TAS') add(nthMonday(y, 3, 2), 'Eight Hours Day');
  if (state === 'WA') add(nthMonday(y, 3, 1), 'Labour Day');

  if (state === 'QLD') add(nthMonday(y, 10, 1), "King's Birthday");
  else if (state === 'WA') add(lastMonday(y, 9), "King's Birthday");
  else add(nthMonday(y, 6, 2), "King's Birthday");

  // State-only days.
  if (state === 'ACT') {
    add(nthMonday(y, 3, 2), 'Canberra Day');
    let r = key(y, 5, 27); // Reconciliation Day: the Monday on or after 27 May
    while (weekday(r) !== 1) r = addDays(r, 1);
    add(r, 'Reconciliation Day');
  }
  if (state === 'SA') add(nthMonday(y, 3, 2), 'Adelaide Cup Day');
  if (state === 'WA') add(nthMonday(y, 6, 1), 'Western Australia Day');
  if (state === 'NT') add(nthMonday(y, 8, 1), 'Picnic Day');
  if (state === 'VIC') add(addDays(nthMonday(y, 11, 1), 1), 'Melbourne Cup');

  // Christmas and Boxing Day (Proclamation Day in SA), with extra days when they fall on a weekend.
  const xmas = key(y, 12, 25);
  const boxing = key(y, 12, 26);
  const boxName = state === 'SA' ? 'Proclamation Day' : 'Boxing Day';
  add(xmas, 'Christmas Day');
  const xw = weekday(xmas);
  // Tasmania: a Sunday Boxing Day moves to the Tuesday instead.
  if (!(state === 'TAS' && xw === 6)) add(boxing, boxName);
  if (xw === 6) {
    add(addDays(xmas, 2), 'Christmas (extra)'); // Mon
    add(addDays(xmas, 3), state === 'TAS' ? boxName : `${boxName} (extra)`); // Tue
  } else if (xw === 0) {
    add(addDays(xmas, 2), 'Christmas (extra)'); // Tue (Mon is Boxing Day)
  } else if (xw === 5) {
    add(addDays(boxing, 2), `${boxName} (extra)`); // Boxing Day Sat -> Mon
  }

  cache.set(ck, h);
  return h;
}

export function holidayName(day: string, state: AuState = current): string | undefined {
  return holidaysFor(Number(day.slice(0, 4)), state).get(day);
}
