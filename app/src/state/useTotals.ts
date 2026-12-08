import { useEffect, useState } from 'react';
import { addDays, daysBetween } from '../engine/time';
import { fyStart, totals } from '../engine/totals';
import { loadDay } from '../services/days';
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
      const from = fyStart(today);
      const n = daysBetween(from, today) + 1;
      const days = [];
      // Small batches keep the screen responsive on a long year.
      for (let i = 0; i < n && live; i += 14) {
        const batch = Array.from({ length: Math.min(14, n - i) }, (_, k) => addDays(from, i + k));
        days.push(...(await Promise.all(batch.map((d) => loadDay(settings, d, now)))));
      }
      if (live) setT(totals(days, today));
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, settings, version, ready]);
  return t;
}
