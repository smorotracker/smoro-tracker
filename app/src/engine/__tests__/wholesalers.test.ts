import { brandMatches, declinedNear, isFood, judgeStop, wholesalerName, worthChecking } from '../wholesalers';
import type { Visit } from '../stops';

// A spot on the Gold Coast (made up). 0.0001 deg lat ≈ 11 m.
const S = { lat: -27.97, lon: 153.36 };
const at = (dLatM: number) => ({ lat: S.lat + dLatM / 111_000, lon: S.lon });
const biz = (name: string, category: string, m: number) => ({ name, category, ...at(m) });

describe('brand names', () => {
  it('matches the way people write them', () => {
    expect(brandMatches('Lawrence & Hanson Southport', 'L&H')).toBe(true);
    expect(brandMatches('L&H Group', 'L&H')).toBe(true);
    expect(brandMatches("Middy's Electrical Molendinar", "Middy's")).toBe(true);
    expect(brandMatches('Middys', "Middy's")).toBe(true);
    expect(brandMatches('Haymans Electrical', 'Haymans')).toBe(true);
    expect(brandMatches('CNW Electrical Wholesale', 'CNW')).toBe(true);
    expect(brandMatches('Bunnings Robina', 'Bunnings')).toBe(true);
  });
  it("doesn't match lookalikes", () => {
    expect(brandMatches('Lucky House Takeaway', 'L&H')).toBe(false);
    expect(brandMatches('Lh Takeaway', 'L&H')).toBe(false);
    expect(brandMatches('Cnwy Cafe', 'CNW')).toBe(false);
    expect(brandMatches('Rex Electrical', 'Rexel')).toBe(false);
  });
});

describe('nearest business wins', () => {
  it('finds the wholesaler when it is the closest business', () => {
    const hit = judgeStop(S, [biz("Middy's Electrical", 'MKPOICategoryStore', 15), biz('Bakers Delight', 'MKPOICategoryBakery', 45)]);
    expect(hit?.brand).toBe("Middy's");
  });
  it('says no when the bakery next door is closer (a food run)', () => {
    expect(judgeStop(S, [biz("Middy's Electrical", 'MKPOICategoryStore', 40), biz('Bakers Delight', 'MKPOICategoryBakery', 10)])).toBeNull();
  });
  it('says no on a near tie with a café', () => {
    expect(judgeStop(S, [biz('Haymans', 'MKPOICategoryStore', 20), biz('Coffee Club', 'MKPOICategoryCafe', 23)])).toBeNull();
  });
  it('says no when the wholesaler is more than 60 m away', () => {
    expect(judgeStop(S, [biz('Haymans', 'MKPOICategoryStore', 75)])).toBeNull();
  });
  it('says no when nothing is nearby or the closest is another shop', () => {
    expect(judgeStop(S, [])).toBeNull();
    expect(judgeStop(S, [biz('Officeworks', 'MKPOICategoryStore', 10), biz('Haymans', 'MKPOICategoryStore', 30)])).toBeNull();
  });
  it('never takes a food business, even with a matching name', () => {
    expect(judgeStop(S, [biz('L H Bakery', 'MKPOICategoryBakery', 5)])).toBeNull();
  });
  it('food categories', () => {
    expect(isFood('MKPOICategoryBakery')).toBe(true);
    expect(isFood('MKPOICategoryGasStation')).toBe(true);
    expect(isFood('MKPOICategoryStore')).toBe(false);
  });
});

describe('worth checking', () => {
  const v = (mins: number, place = false): Visit => ({
    ...S, arrive: 0, lastInside: mins * 60_000, leave: mins * 60_000, leaveEstimated: false, pingCount: 3,
    ...(place ? { place: { id: 'x', name: 'Shed', kind: 'shed' as const, radius: 100, ...S } } : {}),
  });
  const pings = (acc: number) => [0, 60_000, 180_000, 240_000].map((t) => ({ t, ...S, acc }));
  it('needs 3+ minutes and a 30 m fix', () => {
    expect(worthChecking(v(4), pings(12), 1e9)).toBe(true);
    expect(worthChecking(v(2), pings(12), 1e9)).toBe(false); // traffic lights
    expect(worthChecking(v(10), pings(65), 1e9)).toBe(false); // fuzzy GPS
    expect(worthChecking(v(10, true), pings(12), 1e9)).toBe(false); // already a saved place
  });
});

describe('asking once', () => {
  it('"No" covers 100 m around that spot', () => {
    expect(declinedNear(at(50), [S])).toBe(true);
    expect(declinedNear(at(150), [S])).toBe(false);
  });
  it('names it brand + suburb', () => {
    expect(wholesalerName('L&H', 'Southport')).toBe('L&H Southport');
    expect(wholesalerName('L&H', null)).toBe('L&H');
  });
});
