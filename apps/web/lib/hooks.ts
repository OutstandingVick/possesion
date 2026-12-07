'use client';
import { useEffect, useMemo, useState } from 'react';
import { marketCopy } from './markets';
import { serverNow, useGame } from '@/store/game';

/** Re-render every `ms` with the server-synced clock. */
export function useNow(ms = 250) {
  const [now, setNow] = useState(() => serverNow());
  useEffect(() => {
    const t = setInterval(() => setNow(serverNow()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

/** Avoid hydration mismatches for state that lives in localStorage. */
export function useHydrated() {
  const [ok, setOk] = useState(false);
  useEffect(() => setOk(true), []);
  return ok;
}

/** Squad legs joined with market copy. */
export function useSquadLegs() {
  const view = useGame((s) => s.view);
  const live = useGame((s) => s.markets);
  const last = useGame((s) => s.lastMatch);
  // A squad kept from a finished match looks its moments up in that match's markets.
  const markets = useMemo(() => (last ? [...last.markets, ...live] : live), [last, live]);
  const sold = useGame((s) => s.sold);
  return useMemo(
    () =>
      (view?.legs ?? []).map((l, i) => {
        const m = markets.find((x) => x.market === l.market);
        const copy = m ? marketCopy(m) : { title: 'Moment', jersey: 'LEG', emoji: '⚽' };
        return {
          ...l,
          index: i,
          marketId: m?.marketId,
          title: copy.title,
          jersey: copy.jersey,
          soldUsdc: sold[i]?.usdc ?? (l.status === 'sold' ? l.value : undefined),
          entry: l.shares > 0 ? l.costUsdc / l.shares : 0,
        };
      }),
    [view, markets, sold],
  );
}
