import { computeDay } from '../day';
import { LatLon } from '../geo';
import { at, MIN } from '../time';
import { Visit } from '../stops';
import { brandRule, checkSpots, Found, isFoodFuel, pickMatch, spotsToCheck, WHOLESALERS } from '../wholesalers';

const p = (dLatM: number, dLonM: number): LatLon => ({ lat: -27.5 + dLatM / 111_000, lon: 153 + dLonM / 98_500 });
const SPOT = p(0, 0);
const match = (brand: string) => WHOLESALERS.find((w) => w.brand === brand)!.match;
const found = (name: string, where: LatLon, address = '1 Sample St'): Found => ({ name, address, ...where });

const visit = (where: LatLon, mins: number, extra: Partial<Visit> = {}): Visit => ({
  ...where,
  arrive: at('2026-12-08', 10),
  lastInside: at('2026-12-08', 10) + mins * MIN,
  leave: at('2026-12-08', 10) + mins * MIN,
  leaveEstimated: false,
  pingCount: 3,
  ...extra,
});

describe('matching Apple Maps results to a wholesaler', () => {
  it('knows L&H by either name', () => {
    expect(pickMatch([found('L&H Capalaba', SPOT)], SPOT, match('L&H'))).not.toBeNull();
    expect(pickMatch([found('Lawrence & Hanson', SPOT)], SPOT, match('L&H'))).not.toBeNull();
    expect(pickMatch([found('Lawrence and Hanson Group', SPOT)], SPOT, match('L&H'))).not.toBeNull();
  });
  it('ignores other shops', () => {
    expect(pickMatch([found('Hungry Jacks', SPOT)], SPOT, match('Haymans'))).toBeNull();
    expect(pickMatch([found('Ideal Plumbing', SPOT)], SPOT, match('Ideal Electrical'))).toBeNull();
  });
  it('ignores a branch too far from where he stopped', () => {
    expect(pickMatch([found('Bunnings Warehouse', p(400, 0))], SPOT, match('Bunnings'))).toBeNull();
    expect(pickMatch([found('Bunnings Warehouse', p(120, 0))], SPOT, match('Bunnings'))).not.toBeNull();
  });
  it('picks the nearest when there are two', () => {
    const near = found('Haymans Electrical A', p(20, 0));
    const far = found('Haymans Electrical B', p(100, 0));
    expect(pickMatch([far, near], SPOT, match('Haymans'))).toBe(near);
  });
});

describe('which stops get checked', () => {
  const now = at('2026-12-08', 12);
  it('skips saved places, drive-bys and spots already checked', () => {
    const saved = visit(p(0, 0), 20, { place: { id: 'h', name: 'Home', kind: 'home', radius: 100, ...SPOT } });
    const driveBy = visit(p(5000, 0), 1);
    const checkedSpot = visit(p(9000, 0), 20);
    const fresh = visit(p(15000, 0), 10);
    const out = spotsToCheck([saved, driveBy, checkedSpot, fresh], [p(9050, 0)], now);
    expect(out).toEqual([fresh]);
  });
  it('checks a stop that is still going', () => {
    expect(spotsToCheck([visit(SPOT, 0, { leave: undefined })], [], now)).toHaveLength(1);
  });
});

describe('checking spots', () => {
  let n = 0;
  const id = () => `auto${++n}`;

  it('auto-saves a match as pending, at the spot where he stopped', async () => {
    const search = async (_lat: number, _lon: number, q: string) =>
      q === 'Haymans Electrical' ? [found('Haymans Electrical Capalaba', p(80, 0), '5 Sample Rd, Capalaba QLD')] : [];
    const [r] = await checkSpots([visit(SPOT, 15)], search, id);
    expect(r.ok).toBe(true);
    expect(r.place).toMatchObject({
      name: 'Haymans',
      kind: 'wholesaler',
      pending: true,
      radius: 60,
      address: '5 Sample Rd, Capalaba QLD',
      detail: 'Haymans Electrical Capalaba',
      lat: SPOT.lat,
      lon: SPOT.lon,
    });
  });
  it('no match: checked, nothing saved', async () => {
    const [r] = await checkSpots([visit(SPOT, 15)], async () => [found('Servo', SPOT)], id);
    expect(r).toMatchObject({ ok: true, place: undefined });
  });
  it('search fails (no signal): not marked checked, tries again later', async () => {
    const [r] = await checkSpots([visit(SPOT, 15)], async () => { throw new Error('offline'); }, id);
    expect(r.ok).toBe(false);
  });
});

it('a pending wholesaler already counts as work (it was auto-saved)', () => {
  const day = '2026-12-08';
  const home = p(0, 0);
  const shop = p(3000, 3000);
  const job = p(8000, 0);
  const ping = (t: number, w: LatLon) => ({ t, ...w });
  const pings = [
    ping(at(day, 0, 5), home),
    ping(at(day, 6, 0), shop), ping(at(day, 6, 10), shop), ping(at(day, 6, 19), shop),
    ping(at(day, 6, 40), job), ...Array.from({ length: 40 }, (_, i) => ping(at(day, 6, 50) + i * 10 * MIN, job)),
    ping(at(day, 14, 0), home),
  ];
  const places = [
    { id: 'home', name: 'Home', kind: 'home' as const, radius: 100, ...home },
    { id: 'a1', name: 'Haymans', kind: 'wholesaler' as const, radius: 60, pending: true, ...shop },
  ];
  const r = computeDay({ day, pings, places, now: at(day, 16) });
  expect(r.rows.map((x) => x.label)).toContain('Haymans');
  expect(r.shift?.start.final).toBe(at(day, 6, 0));
});

describe('wholesalers to look for (editable list, from the Muse tracker)', () => {
  it('a brand Codie adds matches on every word', () => {
    const r = brandRule('Rexel');
    expect(r.match.test('Rexel Electrical Supplies Capalaba')).toBe(true);
    expect(r.match.test('Rexford Motors')).toBe(false);
    expect(brandRule('Middy Electrical').match.test('Middys Electrical')).toBe(false);
    expect(brandRule('Middy Electrical').match.test('Middy Electrical Wholesale')).toBe(true);
  });
  it('known brands keep their tuned rule', () => {
    expect(brandRule('l&h').match.test('Lawrence & Hanson')).toBe(true);
  });
  it('only searches for the brands on the list', async () => {
    const queries: string[] = [];
    const search = async (_a: number, _b: number, q: string) => {
      queries.push(q);
      return q === 'Rexel' ? [found('Rexel Capalaba', SPOT)] : [];
    };
    const [res] = await checkSpots([visit(SPOT, 10)], search, () => 'x', ['Rexel']);
    expect(queries).toEqual(['Rexel']);
    expect(res.place?.name).toBe('Rexel');
  });
});

describe('food / fuel check for "Start earlier?"', () => {
  it('a servo within 40 m: yes', async () => {
    const search = async (_a: number, _b: number, q: string) => (q === 'petrol station' ? [found('Ampol Foodary', p(25, 0))] : []);
    expect(await isFoodFuel(SPOT, search)).toBe(true);
  });
  it('a cafe 100 m away: no', async () => {
    const search = async (_a: number, _b: number, q: string) => (q === 'cafe' ? [found('Corner Cafe', p(100, 0))] : []);
    expect(await isFoodFuel(SPOT, search)).toBe(false);
  });
});
