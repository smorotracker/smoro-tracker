import { addDays, weekday } from './time';

// Queensland state-wide public holidays.
// Includes the Ekka show day (Brisbane area; the Wednesday from 10 to 16 August),
// as the Muse tracker did. NOT included: the Christmas Eve 6pm–midnight part-day.
// Check against qld.gov.au before relying on these.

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

function firstMonday(y: number, m: number): string {
  let d = key(y, m, 1);
  while (weekday(d) !== 1) d = addDays(d, 1);
  return d;
}

/** Saturday or Sunday -> next Monday (used for New Year and Australia Day). */
function mondayIfWeekend(d: string): string | null {
  const w = weekday(d);
  if (w === 6) return addDays(d, 2);
  if (w === 0) return addDays(d, 1);
  return null;
}

/** Royal Queensland Show (Ekka) holiday: the Wednesday from 10 to 16 August. */
function ekka(y: number): string {
  let d = key(y, 8, 10);
  while (weekday(d) !== 3) d = addDays(d, 1);
  return d;
}

const cache = new Map<number, Map<string, string>>();

export function holidaysFor(y: number): Map<string, string> {
  const hit = cache.get(y);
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
  add(addDays(easter, -1), 'Easter Saturday');
  add(easter, 'Easter Sunday');
  add(addDays(easter, 1), 'Easter Monday');

  const anzac = key(y, 4, 25);
  add(anzac, 'Anzac Day');
  if (weekday(anzac) === 0) add(addDays(anzac, 1), 'Anzac Day (extra)'); // Sunday -> Monday
  add(ekka(y), 'Ekka');
  add(firstMonday(y, 5), 'Labour Day');
  add(firstMonday(y, 10), "King's Birthday");

  const xmas = key(y, 12, 25);
  const boxing = key(y, 12, 26);
  add(xmas, 'Christmas Day');
  add(boxing, 'Boxing Day');
  const xw = weekday(xmas);
  if (xw === 6) {
    add(addDays(xmas, 2), 'Christmas (extra)'); // Mon
    add(addDays(xmas, 3), 'Boxing Day (extra)'); // Tue
  } else if (xw === 0) {
    add(addDays(xmas, 2), 'Christmas (extra)'); // Tue (Mon is Boxing Day)
  } else if (xw === 5) {
    add(addDays(boxing, 2), 'Boxing Day (extra)'); // Boxing Day Sat -> Mon
  }

  cache.set(y, h);
  return h;
}

export function holidayName(day: string): string | undefined {
  return holidaysFor(Number(day.slice(0, 4))).get(day);
}
