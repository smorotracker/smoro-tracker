import { pay } from '../day';
import { rates, setOrdinaryRate } from '../rates';
import { RULES } from '../rules';

describe('pay rate from Settings', () => {
  afterEach(() => setOrdinaryRate(undefined));
  it('defaults to the rules', () => {
    expect(rates().ordinary).toBe(RULES.ordinaryRate);
    expect(rates().overtime).toBeCloseTo(RULES.overtimeRate);
  });
  it('uses your rate, overtime at time and a half', () => {
    setOrdinaryRate(30);
    expect(pay(8 * 60).pay).toBeCloseTo(7.6 * 30 + 0.4 * 45);
  });
  it('ignores nonsense', () => {
    setOrdinaryRate(-5);
    expect(rates().ordinary).toBe(RULES.ordinaryRate);
  });
});
