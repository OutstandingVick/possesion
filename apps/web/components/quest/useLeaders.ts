'use client';
/** Top squads from the house bot, refreshed every 10s. null while loading, [] when offline or empty. */
import { useEffect, useState } from 'react';
import { api, type LeaderRow } from '@/lib/api';

export function useLeaders(limit = 4): LeaderRow[] | null {
  const [rows, setRows] = useState<LeaderRow[] | null>(null);
  useEffect(() => {
    let stop = false;
    const load = () =>
      api
        .leaderboard()
        .then((r) => !stop && setRows(r.squads.slice(0, limit)))
        .catch(() => !stop && setRows([]));
    void load();
    const t = setInterval(load, 10_000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [limit]);
  return rows;
}
