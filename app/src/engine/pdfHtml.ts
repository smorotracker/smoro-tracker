import { flatRate, KIND_LABEL, PayKind, rates } from './rates';
import { dayPay } from './day';
import { addDays, DAY_SHORT, dateNum, fmtDayShort, fmtMins, fmtTime, MONTH_SHORT, monthIdx, weekday } from './time';
import { DayResult } from './types';
import { summariseWeek } from './week';

// The page that becomes the PDF timesheet or invoice. Plain HTML + CSS so the phone can print it.

export type PdfKind = 'timesheet' | 'invoice';

export type PdfInfo = {
  kind: PdfKind;
  name?: string; // your name
  abn?: string; // invoice only
  billTo?: string; // invoice only
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const money = (n: number) => `$${n.toFixed(2)}`;

export function weekPdfHtml(days: DayResult[], today: string, info: PdfInfo): string {
  const w = summariseWeek(days, today);
  const end = addDays(w.start, 6);
  const period = `${fmtDayShort(w.start)} – ${fmtDayShort(end)} ${end.slice(0, 4)}`;
  const invoice = info.kind === 'invoice';
  const rows: string[] = [];
  let ordMins = 0;
  let otMins = 0;
  const special = new Map<PayKind, { mins: number; pay: number }>();
  const otByX = new Map<number, { mins: number; rate: number }>(); // overtime by step (1.5×, 2×)
  for (const d of days) {
    if (d.day > today) continue;
    const sh = d.shift;
    const name = `${DAY_SHORT[weekday(d.day)]} ${dateNum(d.day)} ${MONTH_SHORT[monthIdx(d.day)]}`;
    if (!sh) {
      const why = d.dayOff?.note ?? d.holiday;
      if (why) rows.push(`<tr class="off"><td>${name}</td><td colspan="4">${esc(why)}</td><td></td></tr>`);
      continue;
    }
    const p = dayPay(d);
    ordMins += p.ordinaryMins;
    otMins += p.overtimeMins;
    for (const o of p.ot) {
      const x = otByX.get(o.x) ?? { mins: 0, rate: o.rate };
      otByX.set(o.x, { mins: x.mins + o.mins, rate: o.rate });
    }
    if (p.specialMins) {
      const x = special.get(p.kind) ?? { mins: 0, pay: 0 };
      special.set(p.kind, { mins: x.mins + p.specialMins, pay: x.pay + p.pay });
    }
    const fin = sh.finish.final === null ? '—' : fmtTime(sh.finish.final);
    const note = d.note ? `<div class="note">${esc(d.note)}</div>` : '';
    const flag = sh.finishEstimated ? ' <span class="flag">est.</span>' : '';
    rows.push(
      `<tr><td>${name}${note}</td><td>${fmtTime(sh.start.final)}</td><td>${fin}${flag}</td><td>${sh.lunchMins.final ? `${sh.lunchMins.final}m` : '—'}</td><td>${(d.paidMins / 60).toFixed(2)}</td><td>${invoice ? money(p.pay) : fmtMins(d.paidMins)}</td></tr>`,
    );
  }
  const ord = rates().ordinary ?? 0;
  const ordPay = (ordMins / 60) * ord;
  const otPay = [...otByX.values()].reduce((a, x) => a + (x.mins / 60) * x.rate, 0);
  const otRows = [...otByX]
    .sort(([a], [b]) => a - b)
    .map(([x, o]) => `<tr><td>Overtime ${x}× ${(o.mins / 60).toFixed(2)} h × ${money(o.rate)}</td><td>${money((o.mins / 60) * o.rate)}</td></tr>`)
    .join('');
  const spRows = [...special].map(([k, x]) => `<tr><td>${KIND_LABEL[k]} ${(x.mins / 60).toFixed(2)} h × ${money(flatRate(k) ?? 0)}</td><td>${money(x.pay)}</td></tr>`).join('');
  const spPay = [...special.values()].reduce((a, x) => a + x.pay, 0);
  const who = info.name ? `<div class="who">${esc(info.name)}${invoice && info.abn ? ` · ABN ${esc(info.abn)}` : ''}</div>` : '';
  const billTo = invoice && info.billTo ? `<div class="bill"><b>Bill to</b><br>${esc(info.billTo).replace(/\n/g, '<br>')}</div>` : '';
  const invNo = invoice ? `<div class="meta">Invoice ${w.start.replace(/-/g, '')} · ${fmtDayShort(today)} ${today.slice(0, 4)}</div>` : '';
  const totals = invoice
    ? `<table class="sum">
        ${ordMins > 0 || !spRows ? `<tr><td>Ordinary ${(ordMins / 60).toFixed(2)} h × ${money(ord)}</td><td>${money(ordPay)}</td></tr>` : ''}
        ${otRows}
        ${spRows}
        <tr class="total"><td>Total</td><td>${money(ordPay + otPay + spPay)}</td></tr>
      </table><p class="small">GST not included.</p>`
    : `<table class="sum">
        <tr><td>Days worked</td><td>${w.daysWorked}</td></tr>
        <tr><td>Overtime</td><td>${fmtMins(w.overtimeMins)}</td></tr>
        <tr class="total"><td>Total hours</td><td>${(w.paidMins / 60).toFixed(2)} (${fmtMins(w.paidMins)})</td></tr>
      </table>`;

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${invoice ? 'Invoice' : 'Timesheet'} ${period}</title>
<style>
  body { font-family: -apple-system, Helvetica, Arial, sans-serif; color: #111; margin: 40px; font-size: 13px; }
  h1 { font-size: 26px; margin: 0 0 4px; }
  .period { font-size: 15px; color: #444; }
  .who { font-size: 15px; font-weight: 700; margin-top: 10px; }
  .meta { color: #666; margin-top: 4px; }
  .bill { margin-top: 14px; }
  table { width: 100%; border-collapse: collapse; margin-top: 20px; }
  th { text-align: left; font-size: 11px; text-transform: uppercase; color: #666; border-bottom: 2px solid #111; padding: 6px 4px; }
  td { padding: 8px 4px; border-bottom: 1px solid #ddd; vertical-align: top; }
  tr.off td { color: #777; }
  .note { color: #555; font-size: 11px; margin-top: 2px; }
  .flag { color: #b06d00; font-size: 11px; }
  .sum { width: 60%; margin-left: auto; }
  .sum td:last-child { text-align: right; font-weight: 700; }
  .total td { border-top: 2px solid #111; font-size: 15px; font-weight: 800; }
  .small { color: #666; font-size: 11px; text-align: right; }
  .foot { margin-top: 40px; color: #999; font-size: 10px; }
</style></head><body>
  <h1>${invoice ? 'Invoice' : 'Timesheet'}</h1>
  <div class="period">Pay week ${period}</div>
  ${who}${invNo}${billTo}
  <table>
    <tr><th>Day</th><th>Start</th><th>Finish</th><th>Lunch</th><th>Hours</th><th>${invoice ? 'Amount' : 'Paid time'}</th></tr>
    ${rows.join('\n    ')}
  </table>
  ${totals}
  <div class="foot">Times recorded automatically by Smoro. "est." means the finish time was estimated.</div>
</body></html>`;
}
