// Wording for the status pill at the top of the map (MapStatus).
import type { DayResult } from '../../engine/types';
import { nowState } from '../../services/liveStatus';
import { hm } from '../../theme';

const dur = (mins: number) => (mins < 60 ? `${Math.max(0, Math.round(mins))} min` : hm(mins));

/** What the pill says: where you are now, and for how long. */
export function statusLine(r: DayResult | null, now: number): { title: string; small: string } {
  if (!r) return { title: 'Loading…', small: '' };
  const sh = r.shift;
  if (r.status === 'dayoff') return { title: r.dayOff?.note ?? 'Day off', small: '' };
  if (!sh) return { title: 'Not at work yet', small: '' };
  if ((r.status === 'finished' || r.status === 'closed') && sh.finish.final !== null) return { title: 'Day done', small: hm(r.paidMins) };
  const n = nowState(r);
  if (!n) return { title: 'At work', small: '' };
  return { title: n.title, small: dur((now - n.sinceMs) / 60000) };
}
