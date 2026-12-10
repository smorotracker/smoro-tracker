import { distance } from './geo';
import { addDays, DAY_SHORT, fmtDayShort, fmtTime, weekday } from './time';
import { DayResult, RouteRow } from './types';

// Car logbook for tax (ATO logbook method). The ATO wants, for at least 12 continuous weeks:
// each work trip's date, start and end odometer, km and purpose, plus the odometer at the
// start and end of the period and the total km driven (ato.gov.au, checked Dec 2026).
// Smoro knows the trips and their km from GPS. It can't read the car's odometer, so the
// person types the real reading at the start (and the end). Readings in between are worked
// out from GPS km and marked ≈.

export const LOGBOOK_WEEKS = 12;

const WORK = new Set(['job', 'shed', 'wholesaler']);
const isWork = (r?: RouteRow) => !!r && WORK.has(r.kind);

export type Trip = {
  day: string;
  start: number; // left the place before
  end: number; // got to the place after
  from: string;
  to: string;
  km: number;
  work: boolean; // between two work places (home to the first job is private travel)
};

/** Every drive on a day, from leaving one stop to reaching the next. */
export function tripsOf(d: DayResult): Trip[] {
  const out: Trip[] = [];
  d.rows.forEach((row, i) => {
    if (row.kind !== 'transit') return;
    const before = d.rows[i - 1];
    const after = d.rows[i + 1];
    if (!before || !after || before.leave === undefined || after.arrive === undefined) return;
    const pts = d.path.filter(([, , t]) => t >= before.leave! && t <= after.arrive!);
    const line = [before, ...pts.map(([lat, lon]) => ({ lat, lon })), after].filter(
      (p): p is { lat: number; lon: number } => p.lat !== undefined && p.lon !== undefined,
    );
    let m = 0;
    for (let k = 1; k < line.length; k++) m += distance(line[k - 1], line[k]);
    out.push({
      day: d.day,
      start: before.leave,
      end: after.arrive,
      from: before.label,
      to: after.label,
      km: m / 1000,
      work: !!d.shift && isWork(before) && isWork(after),
    });
  });
  return out;
}

export type LogbookSetup = {
  car?: string; // make, model, engine size
  rego?: string;
  startDay?: string; // first day of the logbook period
  startOdo?: number; // real odometer reading at the start
  endOdo?: number; // real reading at the end, typed in when the 12 weeks are up
};

export type LogTrip = Trip & { odoStart: number; odoEnd: number; purpose: string };

export type Logbook = {
  startDay: string;
  endDay: string; // last day of the 12 weeks
  today: string;
  weeksDone: number; // whole weeks so far, capped at 12
  complete: boolean;
  trips: LogTrip[]; // work trips only, oldest first
  workKm: number;
  trackedKm: number; // every tracked drive in the period
  startOdo?: number;
  endOdo?: number; // real reading if typed, else start + tracked km (≈)
  endOdoTyped: boolean;
  totalKm?: number; // end odometer − start odometer
  workPct?: number; // work km ÷ total km, 0–100
};

export const logbookEnd = (startDay: string) => addDays(startDay, LOGBOOK_WEEKS * 7 - 1);

/** Purpose line for a work trip, in plain words. */
const purposeOf = (t: Trip) => `Work travel: ${t.from} to ${t.to}`;

export function logbook(days: DayResult[], setup: LogbookSetup & { startDay: string }, today: string): Logbook {
  const endDay = logbookEnd(setup.startDay);
  const last = today < endDay ? today : endDay;
  const inRange = days.filter((d) => d.day >= setup.startDay && d.day <= last).sort((a, b) => a.day.localeCompare(b.day));
  const base = setup.startOdo;
  let run = 0;
  const trips: LogTrip[] = [];
  let workKm = 0;
  for (const d of inRange) {
    for (const t of tripsOf(d)) {
      const from = run;
      run += t.km;
      if (!t.work) continue;
      workKm += t.km;
      trips.push({ ...t, purpose: purposeOf(t), odoStart: (base ?? 0) + from, odoEnd: (base ?? 0) + run });
    }
  }
  const days0 = Math.round((Date.parse(last) - Date.parse(setup.startDay)) / 86_400_000) + 1;
  const complete = today >= endDay;
  const endOdoTyped = setup.endOdo !== undefined && base !== undefined && setup.endOdo >= base;
  const endOdo = endOdoTyped ? setup.endOdo : base !== undefined ? base + run : undefined;
  const totalKm = endOdo !== undefined && base !== undefined ? endOdo - base : run || undefined;
  return {
    startDay: setup.startDay,
    endDay,
    today,
    weeksDone: Math.min(LOGBOOK_WEEKS, Math.max(0, Math.floor(days0 / 7))),
    complete,
    trips,
    workKm,
    trackedKm: run,
    startOdo: base,
    endOdo,
    endOdoTyped,
    totalKm,
    workPct: totalKm ? Math.min(100, (workKm / totalKm) * 100) : undefined,
  };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const km1 = (n: number) => n.toLocaleString('en-AU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const odo = (n: number | undefined, approx: boolean) => (n === undefined ? '—' : `${approx ? '≈ ' : ''}${Math.round(n).toLocaleString('en-AU')}`);
const dayText = (d: string) => `${DAY_SHORT[weekday(d)]} ${fmtDayShort(d)} ${d.slice(0, 4)}`;

/** The logbook as a printable page (shared as a PDF). */
export function logbookHtml(b: Logbook, setup: LogbookSetup, name?: string): string {
  const rows = b.trips
    .map(
      (t) =>
        `<tr><td>${dayText(t.day)}</td><td>${fmtTime(t.start)} – ${fmtTime(t.end)}</td><td>${esc(t.purpose)}</td><td>${esc(t.to)}</td><td class="n">${odo(t.odoStart, true)}</td><td class="n">${odo(t.odoEnd, true)}</td><td class="n">${km1(t.km)}</td></tr>`,
    )
    .join('');
  const period = `${dayText(b.startDay)} to ${dayText(b.endDay)}`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Car logbook</title>
<style>
  body { font-family: -apple-system, Helvetica, Arial, sans-serif; color: #111; margin: 36px; font-size: 12px; }
  h1 { font-size: 24px; margin: 0 0 4px; } .sub { color: #555; font-size: 14px; }
  .grid { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 18px; }
  .box { border: 1px solid #ddd; border-radius: 10px; padding: 10px 12px; min-width: 130px; }
  .box b { display: block; font-size: 18px; } .box span { color: #666; font-size: 10px; text-transform: uppercase; }
  table { width: 100%; border-collapse: collapse; margin-top: 20px; }
  th { text-align: left; font-size: 10px; text-transform: uppercase; color: #666; border-bottom: 2px solid #111; padding: 5px 4px; }
  td { padding: 6px 4px; border-bottom: 1px solid #ddd; vertical-align: top; } .n { text-align: right; white-space: nowrap; }
  .note { color: #666; font-size: 10.5px; margin-top: 20px; line-height: 1.5; }
</style></head><body>
  <h1>Car logbook</h1>
  <div class="sub">${period}${b.complete ? '' : ` · week ${b.weeksDone} of ${LOGBOOK_WEEKS} so far`}${name ? ` · ${esc(name)}` : ''}</div>
  <div class="sub">${esc(setup.car || 'Car not set')}${setup.rego ? ` · Rego ${esc(setup.rego)}` : ''}</div>
  <div class="grid">
    <div class="box"><span>Odometer at start</span><b>${odo(b.startOdo, false)}</b></div>
    <div class="box"><span>Odometer at end</span><b>${odo(b.endOdo, !b.endOdoTyped)}</b></div>
    <div class="box"><span>Total km</span><b>${b.totalKm === undefined ? '—' : `${b.endOdoTyped ? '' : '≈ '}${km1(b.totalKm)}`}</b></div>
    <div class="box"><span>Work km</span><b>${km1(b.workKm)}</b></div>
    <div class="box"><span>Work use</span><b>${b.workPct === undefined ? '—' : `${b.workPct.toFixed(0)}%`}</b></div>
    <div class="box"><span>Work trips</span><b>${b.trips.length}</b></div>
  </div>
  <table><tr><th>Date</th><th>Time</th><th>Purpose</th><th>To</th><th class="n">Odo start</th><th class="n">Odo end</th><th class="n">Km</th></tr>${rows || '<tr><td colspan="7">No work trips yet.</td></tr>'}</table>
  <div class="note">
    Trips and km recorded automatically by Smoro from the phone's GPS as each drive happened. Work trips are drives between work places during the day (jobs, the shed, wholesalers). Home to the first job and the last job home are left out as private travel.
    Odometer readings marked ≈ are worked out from the start reading plus GPS km, and can drift from the car's real odometer. Write down the real reading at the start and end of the 12 weeks and enter both in Smoro.
    The ATO logbook method needs at least 12 continuous weeks that are typical of your travel, and the logbook is kept for 5 years. Check with the ATO or a tax agent before you claim.
  </div>
</body></html>`;
}
