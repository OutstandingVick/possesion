'use client';
/** Real leaderboard from the house bot, shown as an arcade high-score screen. */
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, type LeaderRow } from '@/lib/api';

const initials = (owner: string) => owner.slice(0, 3).toUpperCase();

export function LiveLeaders() {
  const [rows, setRows] = useState<LeaderRow[] | null>(null);
  useEffect(() => {
    let stop = false;
    const load = () =>
      api
        .leaderboard()
        .then((r) => !stop && setRows(r.squads.slice(0, 5)))
        .catch(() => !stop && setRows([]));
    void load();
    const t = setInterval(load, 10_000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, []);

  return (
    <section aria-label="Live high scores" className="mx-auto w-full max-w-[440px] px-5 py-14">
      <p className="brand-text text-xs font-bold uppercase tracking-[0.3em] text-brand-purple-soft">
        Live from the match server
      </p>
      <h2 className="brand-display chrome-text mt-2 text-[34px]">High scores</h2>
      <div className="crt mt-6 rounded-[20px] p-5">
        {rows === null ? (
          <p className="brand-text relative blink text-center text-sm text-white/60">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="brand-text relative text-center text-sm text-white/70">
            No squads yet this match. <span className="text-brand-lime">Be player one.</span>
          </p>
        ) : (
          <ol className="relative flex flex-col gap-2">
            {rows.map((r) => (
              <li key={r.squad} className="brand-text flex items-center gap-3 text-sm">
                <span className="brand-display w-7 text-brand-purple-soft">{r.rank}</span>
                <span className="brand-display flex-1 tracking-[0.3em] text-white">
                  {initials(r.owner)}
                </span>
                <span
                  className={`brand-display tabular-nums ${r.pnlPct >= 0 ? 'text-brand-lime' : 'text-down'}`}
                >
                  {r.pnlPct >= 0 ? '+' : ''}
                  {r.pnlPct.toFixed(1)}%
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
      <Link
        href="/leaderboard"
        className="brand-text mt-3 block text-center text-sm font-bold text-brand-purple-soft"
      >
        Full leaderboard →
      </Link>
    </section>
  );
}
