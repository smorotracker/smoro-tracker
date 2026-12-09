import { useEffect, useMemo, useState } from 'react';
import { addDays } from '../engine/time';
import { DayResult } from '../engine/types';
import { loadDay, peekDay } from '../services/days';
import { useApp } from './AppState';

/** The 7 days of the pay week that starts on `start` (a Thursday). Reloads on edits and each minute. */
export function useWeek(start: string): DayResult[] | null {
  const { settings, version, now, ready } = useApp();
  const [got, setGot] = useState<{ start: string; days: DayResult[] } | null>(null);
  const minute = Math.floor(now / 60_000);
  // Every day already worked out? Draw straight away.
  const hit = useMemo(() => {
    if (!ready) return null;
    const days = Array.from({ length: 7 }, (_, i) => peekDay(settings, addDays(start, i), now, version));
    return days.every(Boolean) ? (days as DayResult[]) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start, settings, version, ready, minute]);
  useEffect(() => {
    if (!ready || hit) return;
    let live = true;
    const week = Array.from({ length: 7 }, (_, i) => addDays(start, i));
    Promise.all(week.map((d) => loadDay(settings, d, now, version))).then((r) => live && setGot({ start, days: r }));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start, settings, version, ready, minute, hit]);
  return hit ?? (got && got.start === start ? got.days : null);
}
