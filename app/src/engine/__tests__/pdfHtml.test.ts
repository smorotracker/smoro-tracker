import { computeDay } from '../day';
import { demoPings, demoPlaces } from '../demo';
import { weekPdfHtml } from '../pdfHtml';
import { addDays, at } from '../time';
import { setOrdinaryRate as setRateForTest } from '../rates';

setRateForTest(17.97); // a sample rate: each person sets their own

const TUE = '2026-12-08';
const now = at(TUE, 23, 59);
const days = Array.from({ length: 7 }, (_, i) => {
  const day = addDays('2026-12-03', i);
  if (day > TUE) return computeDay({ day, pings: [], places: [], now });
  return computeDay({ day, pings: [...demoPings(addDays(day, -1), now).slice(-1), ...demoPings(day, now)], places: demoPlaces, now });
});

describe('PDF page', () => {
  it('timesheet lists worked days and total hours', () => {
    const html = weekPdfHtml(days, TUE, { kind: 'timesheet', name: 'Codie' });
    expect(html).toContain('<h1>Timesheet</h1>');
    expect(html).toContain('Pay week 3 Dec – 9 Dec 2026');
    expect(html).toContain('Mon 7 Dec');
    expect(html).toContain('Total hours');
    expect(html).not.toContain('Wed 9 Dec');
  });

  it('invoice shows rates, total and bill-to', () => {
    const html = weekPdfHtml(days, TUE, { kind: 'invoice', name: 'Codie', abn: '12 345', billTo: 'Sparky Co\nBrisbane' });
    expect(html).toContain('<h1>Invoice</h1>');
    expect(html).toContain('× $17.97');
    expect(html).toContain('Sparky Co<br>Brisbane');
    expect(html).toContain('ABN 12 345');
    expect(html).toMatch(/Total<\/td><td>\$\d+\.\d\d/);
  });

  it('escapes typed text', () => {
    const html = weekPdfHtml(days.map((d) => (d.day === TUE ? { ...d, note: '<b>x</b>' } : d)), TUE, { kind: 'timesheet', name: 'A & B' });
    expect(html).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(html).toContain('A &amp; B');
  });
});
