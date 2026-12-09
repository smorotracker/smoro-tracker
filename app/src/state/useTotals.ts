import { useEffect, useState } from 'react';
import { fyStart, totals } from '../engine/totals';
import { loadRange } from '../services/days';
import { useApp } from './AppState';

export type Totals = ReturnType<typeof totals>;

// The last answer, so a screen opened again shows it at once instead of a spinner.
let last: { key: string; t: Totals } | null = null;

/** Month and financial-year totals. Heavier than a week, so it only reloads after edits, not every minute. */
export function useTotals(): Totals | null {
  const { settings, version, now, ready, today } = useApp();
  const key = `${version}|${settings.demo ? 1 : 0}|${settings.holidays ? 1 : 0}|${today}`;
  const [t, setT] = useState<Totals | null>(last?.key === key ? last.t : null);
  useEffect(() => {
    if (!ready) return;
    if (last?.key === key) {
      setT(last.t);
      return;
    }
    let live = true;
    (async () => {
      const days = await loadRange(settings, fyStart(today), today, now, version);
      const next = totals(days, today);
      last = { key, t: next };
      if (live) setT(next);
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready]);
  return t;
}
