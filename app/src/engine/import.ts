import type { LocationEvent } from './types';

/**
 * Converts OwnTracks location messages (what codie's live tracker records today)
 * into Smoro events, so real past days can be replayed through the engine.
 * Accepts the JSON payloads OwnTracks posts: { _type: 'location', lat, lon, tst }.
 * Transition messages ({ _type: 'transition', event: 'enter'|'leave', desc }) become enter/exit.
 */
export function fromOwnTracks(messages: unknown[]): LocationEvent[] {
  const out: LocationEvent[] = [];
  for (const m of messages) {
    if (!m || typeof m !== 'object') continue;
    const o = m as Record<string, unknown>;
    const lat = Number(o.lat);
    const lon = Number(o.lon);
    const tst = Number(o.tst);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(tst)) continue;
    if (o._type === 'location') {
      out.push({ t: tst * 1000, lat, lon, kind: 'ping' });
    } else if (o._type === 'transition') {
      const ev = o.event === 'enter' ? 'enter' : o.event === 'leave' ? 'exit' : null;
      if (ev) out.push({ t: tst * 1000, lat, lon, kind: ev, placeId: typeof o.desc === 'string' ? o.desc : undefined });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}
