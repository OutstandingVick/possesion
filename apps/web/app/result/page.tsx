'use client';
import {
  IconArrowRight,
  IconCircleCheck,
  IconCircleX,
  IconExternalLink,
  IconFlame,
  IconHourglass,
  IconRepeat,
  IconShare3,
  IconTrophy,
} from '@tabler/icons-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Glyph } from '@/components/Glyph';
import { LegBubbles } from '@/components/LegBubbles';
import { RingGauge } from '@/components/RingGauge';
import { Button, Empty, Shell, Spinner } from '@/components/ui';
import { api, type LeaderRow } from '@/lib/api';
import { badgesFor, progressFor } from '@/lib/badges';
import { explorerTx } from '@/lib/config';
import { ngn, pct, usd } from '@/lib/format';
import { useHydrated, useSquadLegs } from '@/lib/hooks';
import { useGame } from '@/store/game';

export default function Result() {
  const hydrated = useHydrated();
  const view = useGame((s) => s.view);
  const squad = useGame((s) => s.squad);
  const status = useGame((s) => s.status);
  const lastMatch = useGame((s) => s.lastMatch);
  const cashedOut = useGame((s) => s.cashedOut);
  const liveHome = useGame((s) => s.home);
  const liveAway = useGame((s) => s.away);
  // A squad kept from a finished match shows that match's score, not the new one's.
  const home = lastMatch?.home ?? liveHome;
  const away = lastMatch?.away ?? liveAway;
  const claim = useGame((s) => s.claim);
  const claiming = useGame((s) => s.claiming);
  const claimSquad = useGame((s) => s.claimSquad);
  const timeline = useGame((s) => s.timeline);
  const feed = useGame((s) => s.feed);
  const legs = useSquadLegs();
  const [board, setBoard] = useState<LeaderRow[] | null>(null);

  useEffect(() => {
    let stop = false;
    const load = () =>
      api
        .leaderboard()
        .then((b) => !stop && setBoard(b.squads))
        .catch(() => {});
    void load();
    const t = setInterval(load, 5000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, []);

  const resolved = legs.length > 0 && legs.every((l) => l.status !== 'open');
  const stake = view?.totalStake ?? 0;
  const soldTotal = legs.reduce(
    (a, l) => a + (l.status === 'sold' ? (l.soldUsdc ?? l.value) : 0),
    0,
  );
  const winnings = legs.reduce((a, l) => a + (l.status === 'won' ? l.shares : 0), 0);
  const returned = soldTotal + winnings;
  const pnlPct = stake > 0 ? ((returned - stake) / stake) * 100 : 0;
  const badges = useMemo(
    () =>
      badgesFor(
        legs.map((l) => ({
          status: l.status,
          costUsdc: l.costUsdc,
          shares: l.shares,
          soldUsdc: l.soldUsdc,
        })),
        { cashedOut: !!cashedOut },
      ),
    [legs, cashedOut],
  );
  const progress = useMemo(
    () =>
      progressFor(
        legs.map((l) => ({ status: l.status, costUsdc: l.costUsdc, shares: l.shares, soldUsdc: l.soldUsdc })),
        pnlPct,
        badges.length,
      ),
    [legs, pnlPct, badges.length],
  );
  const rank = board?.find((r) => r.squad === squad);
  const shareQs = new URLSearchParams({
    score: `${home.goals}-${away.goals}`,
    pnl: pnlPct.toFixed(1),
    legs: legs.map((l) => `${l.jersey}~${l.side}~${l.status}`).join('|'),
    badges: badges.map((b) => b.id).join(','),
    rank: rank ? String(rank.rank) : '',
  }).toString();

  if (!hydrated)
    return (
      <Shell>
        <Spinner />
      </Shell>
    );
  if (!squad)
    return (
      <Shell back="/lobby" title="Result">
        <Empty title="No slip this match">
          <Link href="/lobby" className="text-lime">
            Back to the pitch <IconArrowRight size={14} className="inline" aria-hidden />
          </Link>
        </Empty>
      </Shell>
    );

  return (
    <Shell back="/live" title="Full time">
      <section className="glass cut-lg edge-lime flex flex-col items-center p-5 text-center">
        <p className="mono-label">
          {status === 'fullTime' || lastMatch ? 'Full time' : 'In play'} · LIV {home.goals}–{away.goals} MUN
        </p>
        <div className="mt-3">
          <RingGauge size={200} value={stake > 0 ? returned / (2 * stake) : 0} down={pnlPct < 0}>
            <p className={`pixel-num text-[32px] ${pnlPct >= 0 ? 'text-up' : 'text-down'}`}>
              {pct(pnlPct)}
            </p>
            <p className="mt-2 font-mono text-[11px] text-white/60">
              {usd(stake)} <IconArrowRight size={11} className="inline" aria-hidden /> <span className="font-bold text-white">{usd(returned)}</span>
            </p>
          </RingGauge>
        </div>
        <p className="font-mono text-[10.5px] text-white/45">
          {ngn(stake)} <IconArrowRight size={10} className="inline" aria-hidden /> {ngn(returned)}
        </p>
        {rank && (
          <Link
            href="/leaderboard"
            className="tag tag-purple mt-3 !py-1.5"
          >
            <IconTrophy size={13} aria-hidden /> #{rank.rank} of {board?.length} on the leaderboard
          </Link>
        )}
      </section>

      {/* XP + streak */}
      <section className="mt-4 grid grid-cols-[1fr_auto] gap-2">
        <div className="glass cut-sm edge-purple p-3">
          <div className="flex items-baseline justify-between">
            <span className="tag tag-purple">Lvl {progress.level}</span>
            <span className="pixel-num text-lg text-brand-lime">+{progress.xp} XP</span>
          </div>
          <div className="mt-2.5 flex gap-[3px]" aria-label={`${Math.round(progress.toNext * 100)}% to level ${progress.level + 1}`}>
            {Array.from({ length: 16 }, (_, i) => (
              <span
                key={i}
                className={`h-2.5 flex-1 rounded-[2px] ${i < Math.round(progress.toNext * 16) ? 'bg-brand-lime shadow-[0_0_6px_rgb(242_255_73/0.6)]' : 'bg-white/10'}`}
              />
            ))}
          </div>
        </div>
        <div className="glass cut-sm edge-pink flex flex-col items-center justify-center px-4">
          <IconFlame size={22} className="text-[#ff5cbe]" aria-hidden />
          <span className="pixel-num mt-1 text-xl text-white">{progress.streak}</span>
          <span className="mono-label !text-[9px]">streak</span>
        </div>
      </section>

      {badges.length > 0 && (
        <section className="mt-4 grid grid-cols-2 gap-2">
          {badges.map((b) => (
            <div
              key={b.id}
              className="glass cut-sm edge-lime drop-in flex items-center gap-3 p-3"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-lime/15 text-brand-lime">
                <Glyph e={b.emoji} size={22} />
              </span>
              <div>
                <p className="font-display text-[13px] leading-none text-brand-lime">{b.name}</p>
                <p className="mt-1 font-mono text-[10px] text-white/55">{b.why}</p>
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="mt-4">
        <LegBubbles
          height={170}
          bubbles={legs.map((l) => ({
            key: l.index,
            label: l.jersey,
            side: l.side,
            stake: l.costUsdc,
            status: l.status,
            value: l.status === 'sold' ? (l.soldUsdc ?? l.value) : l.value,
          }))}
        />
      </section>

      <section className="glass cut-sm edge-cyan mt-4 p-3">
        <h2 className="chrome-head mb-2 text-base">Per-leg breakdown</h2>
        <table className="w-full text-sm">
          <tbody>
            {legs.map((l) => (
              <tr key={l.index} className="border-t border-white/5">
                <td className="py-2 pr-2">
                  <p className="font-semibold leading-tight">{l.title}</p>
                  <p className="font-mono text-[10.5px] text-white/50">
                    {l.side === 'yes' ? 'BACK' : 'FADE'} · cost {usd(l.costUsdc)}
                  </p>
                </td>
                <td className="py-2 text-right">
                  <span
                    className={`tag ${l.status === 'won' ? 'tag-up' : l.status === 'lost' ? 'tag-down' : ''}`}
                  >
                    {(() => {
                      const [I, word] =
                        l.status === 'won'
                          ? [IconCircleCheck, 'Won']
                          : l.status === 'lost'
                            ? [IconCircleX, 'Lost']
                            : l.status === 'sold'
                              ? [IconRepeat, 'Sold']
                              : [IconHourglass, 'Open'];
                      return (
                        <>
                          <I size={12} aria-hidden /> {word}
                        </>
                      );
                    })()}
                  </span>
                  <p className="pixel-num mt-1 text-sm">
                    {usd(
                      l.status === 'won'
                        ? l.shares
                        : l.status === 'sold'
                          ? (l.soldUsdc ?? l.value)
                          : l.status === 'lost'
                            ? 0
                            : l.value,
                    )}
                  </p>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {timeline.length > 1 && (
        <section className="glass cut-sm edge-purple mt-4 p-3">
          <h2 className="chrome-head mb-2 text-base">Your match</h2>
          <ul className="text-sm">
            {timeline.map((r) => (
              <li key={r.key} className="flex justify-between border-t border-white/5 py-1.5">
                <span className="text-white/70">
                  <span className="mr-2 font-mono text-[11px] tabular-nums text-brand-purple-soft">{r.minute}&apos;</span>
                  {r.key.startsWith('seq:') && r.seq > 0
                    ? (feed.find((f) => f.seq === r.seq)?.text.replace(/^\d+' /, '') ?? r.label)
                    : r.label}
                </span>
                <span className="tabular-nums">
                  {usd(r.value)}{' '}
                  <span className={r.pnl >= 0 ? 'text-up' : 'text-down'}>{pct(r.pnl)}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="sticky bottom-[calc(max(env(safe-area-inset-bottom),12px)+64px)] mt-4 flex flex-col gap-2 bg-gradient-to-t from-[#08070b] via-[#08070b] to-transparent pb-1 pt-3">
        {claim ? (
          <a
            href={explorerTx(claim.sig)}
            target="_blank"
            rel="noreferrer"
            className="glass cut-sm edge-lime py-3 text-center text-sm font-semibold text-lime"
          >
            <IconCircleCheck size={15} className="inline align-[-0.15em]" aria-hidden /> Claimed{' '}
            {usd(claim.payout)} · View on Explorer{' '}
            <IconExternalLink size={14} className="inline align-[-0.1em]" aria-hidden />
          </a>
        ) : (
          <Button
            onClick={() => void claimSquad()}
            disabled={!resolved || claiming || view?.status === 'settled'}
          >
            {claiming
              ? 'Claiming…'
              : !resolved
                ? 'Waiting for results…'
                : view?.status === 'settled'
                  ? 'Claimed'
                  : `Claim ${usd(winnings)}`}
          </Button>
        )}
        <Link
          href={`/share?${shareQs}`}
          className="font-display flex h-12 items-center justify-center gap-2 rounded-full bg-white/[0.06] text-sm ring-1 ring-inset ring-brand-purple-soft/50"
        >
          <IconShare3 size={18} aria-hidden /> Share your squad
        </Link>
      </div>
    </Shell>
  );
}
