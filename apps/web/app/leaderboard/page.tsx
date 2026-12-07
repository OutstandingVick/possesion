'use client';
import { IconMedal } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { Empty, Shell, Spinner } from '@/components/ui';
import { api, type LeaderRow } from '@/lib/api';
import { pct, shortKey, usd } from '@/lib/format';
import { useGame } from '@/store/game';

/** Gold, silver, bronze. */
const MEDAL = ['#f2ff49', '#d6d3e0', '#e0925a'];

export default function Leaderboard() {
  const [rows, setRows] = useState<LeaderRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const squad = useGame((s) => s.squad);
  const minute = useGame((s) => s.minute);
  const status = useGame((s) => s.status);

  useEffect(() => {
    let stop = false;
    const load = () =>
      api
        .leaderboard()
        .then((b) => {
          if (stop) return;
          setRows(b.squads);
          setError(null);
        })
        .catch((e: Error) => !stop && setError(e.message));
    void load();
    const t = setInterval(load, 3000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, []);

  return (
    <Shell back="/lobby" title="Leaderboard" tabs>
      <p className="mono-label mb-3">
        Liverpool vs Manchester United ·{' '}
        {status === 'live' ? `${minute}'` : status === 'fullTime' ? 'Full time' : 'Pre-match'}
      </p>
      {error && !rows && <Empty title="Can’t reach the match server">{error}</Empty>}
      {!rows && !error && <Spinner label="Loading rankings…" />}
      {rows && !rows.length && <Empty title="No squads yet">Be the first to lock one in.</Empty>}
      {rows && rows.length >= 3 && (
        <section aria-label="Top three" className="mb-4 grid grid-cols-3 items-end gap-2">
          {[1, 0, 2].map((i) => {
            const r = rows[i]!;
            const h = ['h-28', 'h-20', 'h-16'][i];
            return (
              <div key={r.squad} className="flex flex-col items-center">
                <IconMedal size={26} stroke={1.8} style={{ color: MEDAL[i] }} aria-hidden />
                <span className="font-display mt-1 text-[11px]">{r.squad === squad ? 'You' : shortKey(r.owner)}</span>
                <span className={`pixel-num mb-1 text-sm ${r.pnlPct >= 0 ? 'text-up' : 'text-down'}`}>{pct(r.pnlPct)}</span>
                <div className={`glass cut-sm w-full ${h} ${i === 0 ? 'edge-lime !bg-lime/15' : 'edge-purple'} grid place-items-center`}>
                  <span className="pixel-num text-2xl text-white/80">{i + 1}</span>
                </div>
              </div>
            );
          })}
        </section>
      )}
      {rows && rows.length > 0 && (
        <ol className="flex flex-col gap-2">
          {rows.map((r) => {
            const mine = r.squad === squad;
            return (
              <li
                key={r.squad}
                className={`glass cut-sm flex items-center gap-3 px-4 py-3 ${mine ? 'edge-lime !bg-lime/10' : ''}`}
              >
                <span
                  className={`pixel-num w-8 text-xl ${r.rank <= 3 ? 'text-lime' : 'text-white/50'}`}
                >
                  {r.rank <= 3 ? (
                    <IconMedal size={22} stroke={2} style={{ color: MEDAL[r.rank - 1] }} aria-label={`Rank ${r.rank}`} />
                  ) : (
                    r.rank
                  )}
                </span>
                <div className="flex-1">
                  <p className="font-display text-[13px]">{mine ? 'You' : shortKey(r.owner)}</p>
                  <p className="font-mono text-[10.5px] text-white/50">
                    stake {usd(r.totalStake)} · {r.status === 'settled' ? 'claimed' : 'live'}
                  </p>
                </div>
                <div className="text-right">
                  <p
                    className={`pixel-num text-lg ${r.pnlPct >= 0 ? 'text-up' : 'text-down'}`}
                  >
                    {pct(r.pnlPct)}
                  </p>
                  <p className="font-mono text-[10.5px] tabular-nums text-white/55">{usd(r.value)}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Shell>
  );
}
