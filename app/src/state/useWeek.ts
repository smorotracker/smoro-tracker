import { useEffect, useState } from 'react';
import { addDays } from '../engine/time';
import { DayResult } from '../engine/types';
import { loadDay } from '../services/days';
import { useApp } from './AppState';

/** The 7 days of the pay week that starts on `start` (a Thursday). Reloads on edits and each minute. */
export function useWeek(start: string): DayResult[] | null {
  const { settings, version, now, ready } = useApp();
  const [got, setGot] = useState<{ start: string; days: DayResult[] } | null>(null);
  const minute = Math.floor(now / 60_000);
  useEffect(() => {
    if (!ready) return;
    let live = true;
    const week = Array.from({ length: 7 }, (_, i) => addDays(start, i));
    Promise.all(week.map((d) => loadDay(settings, d, now, version))).then((r) => live && setGot({ start, days: r }));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start, settings, version, ready, minute]);
  return got && got.start === start ? got.days : null;
}
