import { useEffect, useState } from 'react';
import { fyStart, totals } from '../engine/totals';
import { loadRange } from '../services/days';
import { useApp } from './AppState';

export type Totals = ReturnType<typeof totals>;

/** Month and financial-year totals. Heavier than a week, so it only reloads after edits, not every minute. */
export function useTotals(): Totals | null {
  const { settings, version, now, ready, today } = useApp();
  const [t, setT] = useState<Totals | null>(null);
  useEffect(() => {
    if (!ready) return;
    let live = true;
    (async () => {
      const days = await loadRange(settings, fyStart(today), today, now, version);
      if (live) setT(totals(days, today));
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, settings, version, ready]);
  return t;
}
