jest.mock('@react-native-async-storage/async-storage', () => ({}));
import { packBackup, unpackBackup } from '../backup';

describe('backup', () => {
  const pairs = [
    ['settings', '{"tracking":true}'],
    ['pings:2026-12-08', '[{"t":1,"lat":-27,"lon":153}]'],
    ['demo:pings:2026-12-08', '[]'],
    ['broken', '{nope'],
    ['empty', null],
  ] as const;

  it('keeps real data and drops demo, empty and damaged keys', () => {
    const b = packBackup(pairs, Date.UTC(2026, 11, 8));
    expect(Object.keys(b.data).sort()).toEqual(['pings:2026-12-08', 'settings']);
    expect(b.app).toBe('smoro');
    expect(b.made).toBe('2026-12-08T00:00:00.000Z');
  });

  it('round-trips through text', () => {
    const text = JSON.stringify(packBackup(pairs, 0));
    const r = unpackBackup(text);
    expect('pairs' in r && Object.fromEntries(r.pairs)).toEqual({
      settings: '{"tracking":true}',
      'pings:2026-12-08': '[{"t":1,"lat":-27,"lon":153}]',
    });
  });

  it('refuses things that are not a backup', () => {
    expect(unpackBackup('hello')).toEqual({ error: "That isn't a Smoro backup." });
    expect(unpackBackup('{"app":"other","data":{}}')).toEqual({ error: "That isn't a Smoro backup." });
    expect('error' in unpackBackup('{"app":"smoro","version":99,"data":{}}')).toBe(true);
  });
});
