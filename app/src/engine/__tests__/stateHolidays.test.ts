import { dayPay, pay } from '../day';
import { holidayName, holidaysFor, setHolidayState } from '../holidays';
import { payKind, setDayRates, setOrdinaryRate } from '../rates';

// Checked against Fair Work's 2027 public holiday list.
const days = (st: Parameters<typeof holidaysFor>[1]) => [...holidaysFor(2027, st).keys()].sort();

describe('public holidays by state (2027)', () => {
  it('QLD: Anzac Sunday moves to Monday, Labour Day in May, King in October', () => {
    expect(holidayName('2027-04-25', 'QLD')).toBeUndefined();
    expect(holidayName('2027-04-26', 'QLD')).toBe('Anzac Day');
    expect(holidayName('2027-05-03', 'QLD')).toBe('Labour Day');
    expect(holidayName('2027-10-04', 'QLD')).toBe("King's Birthday");
    expect(holidayName('2027-03-27', 'QLD')).toBe('Easter Saturday');
  });
  it('NSW', () => {
    expect(days('NSW')).toEqual(
      ['2027-01-01', '2027-01-26', '2027-03-26', '2027-03-27', '2027-03-28', '2027-03-29', '2027-04-25', '2027-04-26', '2027-06-14', '2027-10-04', '2027-12-25', '2027-12-26', '2027-12-27', '2027-12-28'],
    );
  });
  it('VIC', () => {
    expect(days('VIC')).toEqual(
      ['2027-01-01', '2027-01-26', '2027-03-08', '2027-03-26', '2027-03-27', '2027-03-28', '2027-03-29', '2027-04-25', '2027-06-14', '2027-11-02', '2027-12-25', '2027-12-26', '2027-12-27', '2027-12-28'],
    );
  });
  it('ACT', () => {
    expect(days('ACT')).toEqual(
      ['2027-01-01', '2027-01-26', '2027-03-08', '2027-03-26', '2027-03-27', '2027-03-28', '2027-03-29', '2027-04-25', '2027-04-26', '2027-05-31', '2027-06-14', '2027-10-04', '2027-12-25', '2027-12-26', '2027-12-27', '2027-12-28'],
    );
  });
  it('SA', () => {
    expect(days('SA')).toEqual(
      ['2027-01-01', '2027-01-26', '2027-03-08', '2027-03-26', '2027-03-27', '2027-03-28', '2027-03-29', '2027-04-25', '2027-06-14', '2027-10-04', '2027-12-25', '2027-12-26', '2027-12-27', '2027-12-28'],
    );
    expect(holidayName('2027-12-26', 'SA')).toBe('Proclamation Day');
  });
  it('WA', () => {
    expect(days('WA')).toEqual(
      ['2027-01-01', '2027-01-26', '2027-03-01', '2027-03-26', '2027-03-28', '2027-03-29', '2027-04-25', '2027-04-26', '2027-06-07', '2027-09-27', '2027-12-25', '2027-12-26', '2027-12-27', '2027-12-28'],
    );
  });
  it('TAS', () => {
    expect(days('TAS')).toEqual(
      ['2027-01-01', '2027-01-26', '2027-03-08', '2027-03-26', '2027-03-29', '2027-04-25', '2027-06-14', '2027-12-25', '2027-12-27', '2027-12-28'],
    );
  });
  it('NT', () => {
    expect(days('NT')).toEqual(
      ['2027-01-01', '2027-01-26', '2027-03-26', '2027-03-27', '2027-03-28', '2027-03-29', '2027-04-26', '2027-05-03', '2027-06-14', '2027-08-02', '2027-12-25', '2027-12-26', '2027-12-27', '2027-12-28'],
    );
  });
  it('follows the state picked in Profile, QLD by default', () => {
    setHolidayState('VIC');
    expect(holidayName('2027-11-02')).toBe('Melbourne Cup');
    setHolidayState('nonsense');
    expect(holidayName('2027-11-02')).toBeUndefined();
    expect(holidayName('2027-05-03')).toBe('Labour Day');
  });
});

describe('your own weekend and holiday rates', () => {
  afterEach(() => {
    setDayRates(undefined);
    setOrdinaryRate(undefined);
  });
  it('not set: weekends and holidays pay like a weekday', () => {
    setOrdinaryRate(30);
    expect(payKind('2027-03-27', 'Easter Saturday')).toBe('weekday');
    expect(dayPay({ day: '2027-03-27', paidMins: 480, holiday: 'Easter Saturday' }).pay).toBeCloseTo(7.6 * 30 + 0.4 * 45);
  });
  it('Saturday and Sunday use your rate for every hour, no overtime on top', () => {
    setOrdinaryRate(30);
    setDayRates({ sat: 45, sun: 60 });
    const sat = dayPay({ day: '2026-12-12', paidMins: 600 });
    expect(sat.kind).toBe('sat');
    expect(sat.pay).toBeCloseTo(10 * 45);
    expect(sat.overtimeMins).toBe(0);
    expect(dayPay({ day: '2026-12-13', paidMins: 120 }).pay).toBeCloseTo(2 * 60);
    expect(dayPay({ day: '2026-12-14', paidMins: 120 }).pay).toBeCloseTo(2 * 30); // Monday
  });
  it('a public holiday rate wins over a weekend rate', () => {
    setDayRates({ sat: 45, holiday: 75 });
    expect(payKind('2027-03-27', 'Easter Saturday')).toBe('holiday');
    expect(pay(240, 'holiday').pay).toBeCloseTo(4 * 75);
    // Holidays switched off in Profile: the day has no holiday name, so the Saturday rate applies
    expect(payKind('2027-03-27')).toBe('sat');
  });
  it('ignores nonsense rates', () => {
    setDayRates({ sat: -1, sun: 5000 });
    expect(payKind('2026-12-12')).toBe('weekday');
  });
});

import { stateForZone } from '../holidays';

describe('state from the phone time zone', () => {
  it('maps Australian zones, QLD when unknown', () => {
    expect(stateForZone('Australia/Sydney')).toBe('NSW');
    expect(stateForZone('Australia/Perth')).toBe('WA');
    expect(stateForZone('Australia/Brisbane')).toBe('QLD');
    expect(stateForZone('Europe/London')).toBe('QLD');
  });
});
