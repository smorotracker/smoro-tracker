import type { DayResult, Place } from '../../../engine/types';
import { mapContent } from '../workdayShared';

const places = [{ id: 'h', name: 'Home', kind: 'home', lat: -28, lon: 153, radius: 100 }] as Place[];
const rows = [{ id: 'j', kind: 'job', label: '1st job', minutes: 60, lat: -28.1, lon: 153.1 }];
const day = (status: string, shift: boolean) => ({ status, shift: shift ? {} : null, rows }) as unknown as DayResult;

describe('what the map shows', () => {
  it('before work or on a day off: saved places, no stops', () => {
    expect(mapContent(day('none', false), places, false)).toEqual({ rows: [], places });
    expect(mapContent(day('dayoff', false), places, false)).toEqual({ rows: [], places });
  });
  it('day running: only the stops', () => {
    expect(mapContent(day('open', true), places, false)).toEqual({ rows, places: [] });
  });
  it('day ended: saved places again', () => {
    expect(mapContent(day('finished', true), places, false)).toEqual({ rows: [], places });
    expect(mapContent(day('closed', true), places, false)).toEqual({ rows: [], places });
  });
  it('a History day open: that day, whatever it is', () => {
    expect(mapContent(day('closed', true), places, true)).toEqual({ rows, places: [] });
  });
});
