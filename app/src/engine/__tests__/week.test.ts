import { computeDay, pay } from '../day';
import { demoPings, demoPlaces } from '../demo';
import { addDays, at } from '../time';
import { DayResult } from '../types';
import { daysCsv, summariseWeek, timesheetText } from '../week';
import { weekTargetMins } from '../workWeek';

const THU = '2026-12-03';
const TUE = '2026-12-08';

function demoWeek(today: string): DayResult[] {
  const now = at(today, 23, 59);
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(THU, i);
    if (day > today) return computeDay({ day, pings: [], places: [], now });
    const pings = [...demoPings(addDays(day, -1), now).slice(-1), ...demoPings(day, now)];
    return computeDay({ day, pings, places: demoPlaces, now });
  });
}

describe('week summary', () => {
  const days = demoWeek(TUE);
  const w = summariseWeek(days, TUE);

  it('adds up worked days and leaves future days out', () => {
    const worked = days.filter((d) => d.shift && d.day <= TUE);
    expect(w.daysWorked).toBe(worked.length);
    expect(w.paidMins).toBe(worked.reduce((a, d) => a + d.paidMins, 0));
    expect(w.pay).toBeCloseTo(worked.reduce((a, d) => a + pay(d.paidMins).pay, 0));
    expect(w.days).toHaveLength(7);
    expect(w.days[6].future).toBe(true); // Wednesday
    expect(w.days[6].mins).toBe(0);
    expect(w.days[5].today).toBe(true);
  });

  it('counts hours left against a 38 hour week', () => {
    expect(weekTargetMins()).toBe(38 * 60);
    expect(w.leftMins).toBe(Math.max(0, 38 * 60 - w.paidMins));
  });

  it('marks weekends as not worked', () => {
    expect(w.days[2].label).toBe('Sat');
    expect(w.days[2].mins).toBe(0);
  });
});

describe('timesheet text', () => {
  const days = demoWeek(TUE);
  const text = timesheetText(days, TUE);

  it('has a heading, one line per worked day and a total', () => {
    expect(text.split('\n')[0]).toBe('Timesheet 3 Dec – 9 Dec 2026');
    for (const d of days.filter((x) => x.shift && x.day <= TUE)) {
      expect(text).toMatch(new RegExp(`\\b${Number(d.day.slice(8))} Dec .*${d.paidMins % 60}m`));
    }
    expect(text).toContain('Total ');
    expect(text).toContain('Pay estimate $');
    expect(text).not.toContain('Wed 9 Dec'); // still to come
  });

  it('shows a day off by its note', () => {
    const withOff = days.map((d) => (d.day === '2026-12-04' ? { ...d, shift: null, paidMins: 0, dayOff: { note: 'Sick' as const, half: false, at: 0 } } : d));
    expect(timesheetText(withOff, TUE)).toMatch(/Fri 4 Dec\s+Sick/);
  });
});

describe('timesheet notes', () => {
  it('puts the day note under the day', () => {
    const days = demoWeek(TUE).map((d) => (d.day === '2026-12-07' ? { ...d, note: 'Rough-in,\nSmith St' } : d));
    const lines = timesheetText(days, TUE).split('\n');
    const i = lines.findIndex((l) => l.startsWith('Mon 7 Dec'));
    expect(lines[i + 1].trim()).toBe('Rough-in, Smith St');
  });
});

describe('csv export', () => {
  it('has a header and one row per worked day, Brisbane 24-hour times', () => {
    const days = demoWeek(TUE).map((d) => (d.day === '2026-12-07' ? { ...d, note: 'Ran cable, "big" job' } : d));
    const lines = daysCsv(days).split('\n');
    expect(lines[0]).toBe('Date,Day,Start,Finish,Lunch (min),Hours,Overtime hours,Finish estimated,Day off,Note,Tracked start,Tracked finish,Edited');
    const worked = days.filter((d) => d.shift);
    expect(lines).toHaveLength(worked.length + 1);
    const mon = lines.find((l) => l.startsWith('2026-12-07'))!;
    expect(mon).toMatch(/^2026-12-07,Mon,\d\d:\d\d,\d\d:\d\d,30,\d+\.\d\d,/);
    expect(mon).toContain(',"Ran cable, ""big"" job",');
  });

  it('keeps the tracked times next to an edited time', () => {
    const days = demoWeek(TUE).map((d) =>
      d.day === '2026-12-08' && d.shift ? { ...d, shift: { ...d.shift, start: { ...d.shift.start, final: d.shift.start.auto - 15 * 60000, source: 'codie' as const } } } : d,
    );
    const tue = daysCsv(days).split('\n').find((l) => l.startsWith('2026-12-08'))!.split(',');
    expect(tue[2]).not.toBe(tue[10]); // Start (edited) differs from Tracked start
    expect(tue[12]).toBe('yes');
  });
});
