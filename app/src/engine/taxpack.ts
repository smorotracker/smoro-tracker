import { pay } from './day';
import { distance } from './geo';
import { yearlyTax } from './savings';
import { fyStart } from './totals';
import { MONTH_LONG } from './time';
import { DayResult, RouteRow } from './types';

// Tax time pack: hours, income and work kilometres for the financial year (1 July – 30 June).
// Work km = driving between work places during the day. Home to the first job and the last job
// home are left out, because the ATO usually treats those as private travel.

const isWork = (r?: RouteRow) => !!r && (r.kind === 'job' || r.kind === 'shed' || r.kind === 'wholesaler');

/** Kilometres driven between work places on one day. */
export function workKm(d: DayResult): number {
  if (!d.shift) return 0;
  let m = 0;
  d.rows.forEach((row, i) => {
    if (row.kind !== 'transit') return;
    const before = d.rows[i - 1];
    const after = d.rows[i + 1];
    if (!isWork(before) || !isWork(after) || before.leave === undefined || after.arrive === undefined) return;
    const pts = d.path.filter(([, , t]) => t >= before.leave! && t <= after.arrive!);
    const line = [before, ...pts.map(([lat, lon]) => ({ lat, lon })), after].filter((p): p is { lat: number; lon: number } => p.lat !== undefined && p.lon !== undefined);
    for (let k = 1; k < line.length; k++) m += distance(line[k - 1], line[k]);
  });
  return m / 1000;
}

export type TaxPack = {
  fyStart: string;
  fyEnd: string;
  days: number;
  hours: number;
  overtimeHours: number;
  gross: number;
  taxEstimate: number; // on the full-year figure, scaled to the part of the year done
  km: number;
  months: { label: string; hours: number; gross: number; km: number }[];
};

export function taxPack(all: DayResult[], today: string): TaxPack {
  const from = fyStart(today);
  const fyEnd = `${Number(from.slice(0, 4)) + 1}-06-30`;
  const worked = all.filter((d) => d.shift && d.day >= from && d.day <= today);
  const byMonth = new Map<string, { label: string; hours: number; gross: number; km: number }>();
  let hours = 0;
  let ot = 0;
  let gross = 0;
  let km = 0;
  for (const d of worked) {
    const h = d.paidMins / 60;
    const g = pay(d.paidMins).pay;
    const k = workKm(d);
    hours += h;
    ot += d.overtimeMins / 60;
    gross += g;
    km += k;
    const key = d.day.slice(0, 7);
    const m = byMonth.get(key) ?? { label: `${MONTH_LONG[Number(key.slice(5)) - 1]} ${key.slice(0, 4)}`, hours: 0, gross: 0, km: 0 };
    m.hours += h;
    m.gross += g;
    m.km += k;
    byMonth.set(key, m);
  }
  const weeks = worked.length ? Math.max(1, (Date.parse(today) - Date.parse(worked[0].day)) / (7 * 86_400_000) + 1 / 7) : 0;
  const fullYear = weeks ? (gross / weeks) * 52 : 0;
  return {
    fyStart: from,
    fyEnd,
    days: worked.length,
    hours,
    overtimeHours: ot,
    gross,
    taxEstimate: weeks ? yearlyTax(fullYear) * Math.min(1, weeks / 52) : 0,
    km,
    months: [...byMonth.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v),
  };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const money = (n: number) => `$${n.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function taxPackHtml(p: TaxPack, name?: string): string {
  const year = `${p.fyStart.slice(0, 4)}–${p.fyEnd.slice(2, 4)}`;
  const rows = p.months
    .map((m) => `<tr><td>${m.label}</td><td>${m.hours.toFixed(1)}</td><td>${money(m.gross)}</td><td>${m.km.toFixed(1)}</td></tr>`)
    .join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Tax time pack ${year}</title>
<style>
  body { font-family: -apple-system, Helvetica, Arial, sans-serif; color: #111; margin: 40px; font-size: 13px; }
  h1 { font-size: 26px; margin: 0 0 4px; } .sub { color: #555; font-size: 15px; }
  .grid { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 20px; }
  .box { border: 1px solid #ddd; border-radius: 10px; padding: 12px 14px; min-width: 140px; }
  .box b { display: block; font-size: 20px; } .box span { color: #666; font-size: 11px; text-transform: uppercase; }
  table { width: 100%; border-collapse: collapse; margin-top: 24px; }
  th { text-align: left; font-size: 11px; text-transform: uppercase; color: #666; border-bottom: 2px solid #111; padding: 6px 4px; }
  td { padding: 7px 4px; border-bottom: 1px solid #ddd; }
  .note { color: #666; font-size: 11px; margin-top: 24px; line-height: 1.5; }
</style></head><body>
  <h1>Tax time pack</h1>
  <div class="sub">Financial year ${year} · 1 July to today${name ? ` · ${esc(name)}` : ''}</div>
  <div class="grid">
    <div class="box"><span>Hours worked</span><b>${p.hours.toFixed(1)}</b></div>
    <div class="box"><span>Days worked</span><b>${p.days}</b></div>
    <div class="box"><span>Overtime hours</span><b>${p.overtimeHours.toFixed(1)}</b></div>
    <div class="box"><span>Pay before tax (est.)</span><b>${money(p.gross)}</b></div>
    <div class="box"><span>Tax on that (est.)</span><b>${money(p.taxEstimate)}</b></div>
    <div class="box"><span>Work km</span><b>${p.km.toFixed(1)}</b></div>
  </div>
  <table><tr><th>Month</th><th>Hours</th><th>Pay (est.)</th><th>Work km</th></tr>${rows}</table>
  <div class="note">
    Work km counts driving between work places during the day (job to job, shed, wholesalers). Driving from home to the first job and from the last job home is left out, because the ATO usually treats that as private.
    Pay and tax are estimates from tracked hours and set rates. Use your income statement in myGov for the real figures. Check with the ATO or a tax agent before you claim.
  </div>
</body></html>`;
}
