import type { Ping } from './types';

/**
 * Converts OwnTracks messages (what the live tracker records today) into Smoro pings,
 * so real past days can be replayed through the engine.
 * location: { _type: 'location', lat, lon, tst, acc? }
 * transition: { _type: 'transition', event: 'enter' | 'leave', lat, lon, tst, desc }
 */
export function fromOwnTracks(messages: unknown[]): Ping[] {
  const out: Ping[] = [];
  for (const m of messages) {
    if (!m || typeof m !== 'object') continue;
    const o = m as Record<string, unknown>;
    const lat = Number(o.lat);
    const lon = Number(o.lon);
    const tst = Number(o.tst);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(tst)) continue;
    const acc = Number.isFinite(Number(o.acc)) ? Number(o.acc) : undefined;
    if (o._type === 'location') out.push({ t: tst * 1000, lat, lon, acc });
    else if (o._type === 'transition' && (o.event === 'enter' || o.event === 'leave')) {
      out.push({
        t: tst * 1000,
        lat,
        lon,
        kind: o.event === 'enter' ? 'enter' : 'exit',
        region: typeof o.desc === 'string' ? o.desc : undefined,
      });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}
