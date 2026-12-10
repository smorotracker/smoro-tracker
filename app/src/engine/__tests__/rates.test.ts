import { pay } from '../day';
import { overtimeSplit, overtimeText, rates, rateSet, setOrdinaryRate, setOvertime } from '../rates';
import { setWorkWeek } from '../workWeek';

describe('pay rate from Profile', () => {
  afterEach(() => {
    setOrdinaryRate(undefined);
    setOvertime(undefined);
    setWorkWeek(undefined);
  });
  it('has no built-in rate: pay is 0 until you set yours', () => {
    expect(rateSet()).toBe(false);
    expect(rates().ordinary).toBeUndefined();
    expect(pay(8 * 60).pay).toBe(0);
    expect(pay(8 * 60).overtimeMins).toBe(24); // hours still split
  });
  it('default overtime: 1.5× for 2 h, then 2×', () => {
    setOrdinaryRate(30);
    expect(overtimeText()).toBe('1.5× for 2 h, then 2×');
    // 11 h: 7.6 ordinary, 2 h at 45, 1.4 h at 60
    expect(pay(11 * 60).pay).toBeCloseTo(7.6 * 30 + 2 * 45 + 1.4 * 60, 6);
    expect(overtimeSplit(200).map((x) => [x.mins, x.x])).toEqual([[120, 1.5], [80, 2]]);
  });
  it('uses your own steps', () => {
    setOrdinaryRate(30);
    setOvertime([{ x: 1.5 }]);
    expect(pay(8 * 60).pay).toBeCloseTo(7.6 * 30 + 0.4 * 45, 6);
    setOvertime([{ mins: 180, x: 1.5 }, { x: 2 }]);
    expect(overtimeText()).toBe('1.5× for 3 h, then 2×');
  });
  it('overtime starts after your usual hours a day', () => {
    setOrdinaryRate(30);
    setWorkWeek({ hoursPerDay: 8 });
    expect(pay(8 * 60).overtimeMins).toBe(0);
    expect(pay(9 * 60).overtimeMins).toBe(60);
  });
  it('ignores nonsense', () => {
    setOrdinaryRate(-5);
    expect(rateSet()).toBe(false);
    setOvertime([{ x: 99 }]);
    expect(overtimeText()).toBe('1.5× for 2 h, then 2×');
  });
});
