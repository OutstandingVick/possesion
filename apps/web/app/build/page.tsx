'use client';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Pitch } from '@/components/Pitch';
import { SwipeDeck } from '@/components/SwipeDeck';
import { Button, ConnBanner, Empty, Shell, Spinner } from '@/components/ui';
import { clock, implied, ngn, usd } from '@/lib/format';
import { useHydrated, useNow } from '@/lib/hooks';
import { marketCopy, sidePrice } from '@/lib/markets';
import { MAX_LEGS, useGame } from '@/store/game';

export default function Build() {
  const router = useRouter();
  const hydrated = useHydrated();
  const markets = useGame((s) => s.markets);
  const picks = useGame((s) => s.picks);
  const skipped = useGame((s) => s.skipped);
  const stake = useGame((s) => s.stakeUsd);
  const status = useGame((s) => s.status);
  const demo = useGame((s) => s.demo);
  const buying = useGame((s) => s.buying);
  const usdc = useGame((s) => s.usdc);
  const { addPick, skip, removePick, setPickStake, resetDeck, lockSquad } = useGame.getState();
  const [editing, setEditing] = useState<string | null>(null);
  const now = useNow(500);

  const open = useMemo(() => markets.filter((m) => m.status === 'open'), [markets]);
  const deck = useMemo(
    () =>
      open.filter((m) => !picks.some((p) => p.market === m.market) && !skipped.includes(m.market)),
    [open, picks, skipped],
  );
  const total = picks.reduce((a, p) => a + p.stake, 0);
  // The director's phase (polled) backs up the socket so a slow WS never hides kick-off.
  const live = status === 'live' || demo?.phase === 'live';
  const cutoff = demo?.joinCutoff ?? 15;
  const minuteNow = Math.max(useGame.getState().minute, demo?.minute ?? 0);
  const locked = live && minuteNow >= cutoff;
  const toKickoff = demo?.kickoffAt ? demo.kickoffAt - now : 0;
  const full = picks.length >= MAX_LEGS;
  const editPick = picks.find((p) => p.market === editing);

  const lock = async () => {
    if (await lockSquad()) router.push('/live');
  };

  if (!hydrated || !markets.length)
    return (
      <Shell back="/lobby" title="Build your squad">
        <Spinner label="Loading moments…" />
      </Shell>
    );

  return (
    <Shell back="/lobby" title="Build your squad">
      <ConnBanner />
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="tag tag-lime">
            {picks.length}/{MAX_LEGS} picks
          </span>
          <span className="flex gap-1" aria-hidden>
            {Array.from({ length: MAX_LEGS }, (_, i) => (
              <span key={i} className={`h-2 w-4 rounded-[2px] ${i < picks.length ? 'bg-lime' : 'bg-white/15'}`} />
            ))}
          </span>
        </div>
        <span className="tag tag-purple">{ngn(stake)}</span>
      </div>

      {full ? (
        <Empty title="Squad full">Tap a player to change their stake, or lock it in.</Empty>
      ) : deck.length ? (
        <SwipeDeck cards={deck} onPick={addPick} onSkip={(m) => skip(m.market)} />
      ) : (
        <Empty title={open.length ? 'That’s every moment' : 'No open moments'}>
          {skipped.length > 0 && (
            <button onClick={resetDeck} className="mt-1 font-semibold text-lime">
              Show skipped again
            </button>
          )}
        </Empty>
      )}

      <div className="mt-4">
        <Pitch
          height={280}
          placeholder="Your picks drop here as players"
          players={picks.map((p, i) => {
            const m = markets.find((x) => x.market === p.market);
            const c = m ? marketCopy(m) : { jersey: 'LEG' };
            return {
              label: c.jersey,
              side: p.side,
              number: i + 1,
              dropIn: true,
              sub: `${p.side === 'yes' ? 'BACK' : 'FADE'} ${usd(p.stake, 0)}`,
              onClick: () => setEditing(p.market),
            };
          })}
        />
      </div>

      <div className="sticky bottom-0 mt-4 bg-gradient-to-t from-ink via-ink to-transparent pb-1 pt-3">
        <Button
          className="w-full"
          disabled={!picks.length || !live || locked || buying || total > usdc + 0.001}
          onClick={lock}
        >
          {buying
            ? 'Locking…'
            : !live
              ? toKickoff > 0
                ? `Locks at kick-off · ${clock(toKickoff)}`
                : 'Waiting for kick-off'
              : locked
                ? `Squads locked at ${cutoff}'`
                : total > usdc + 0.001
                  ? 'Not enough balance'
                  : `Lock squad · ${usd(total)} · before ${cutoff}'`}
        </Button>
        <p className="mt-1.5 text-center text-[11px] text-white/45">
          All legs in one Solana transaction
        </p>
      </div>

      {editPick && (
        <div
          className="fixed inset-0 z-40 flex items-end bg-black/60"
          onClick={() => setEditing(null)}
        >
          <div
            className="mx-auto w-full max-w-[440px] rounded-t-3xl border-t border-white/10 bg-pitch-900 p-5 pb-[max(env(safe-area-inset-bottom),20px)]"
            onClick={(e) => e.stopPropagation()}
          >
            {(() => {
              const m = markets.find((x) => x.market === editPick.market)!;
              return (
                <>
                  <p className="text-xs uppercase tracking-widest text-white/50">
                    {editPick.side === 'yes' ? 'Backing' : 'Fading'} ·{' '}
                    {implied(sidePrice(m, editPick.side))} chance
                  </p>
                  <h3 className="font-display text-3xl font-extrabold">{marketCopy(m).title}</h3>
                  <div className="mt-4 flex items-center justify-between">
                    <button
                      className="h-12 w-12 rounded-full bg-white/10 text-2xl"
                      aria-label="Less"
                      onClick={() => setPickStake(editPick.market, editPick.stake - 1)}
                    >
                      −
                    </button>
                    <div className="text-center">
                      <p className="font-display text-4xl font-extrabold tabular-nums">
                        {ngn(editPick.stake)}
                      </p>
                      <p className="text-sm text-white/55">{usd(editPick.stake)}</p>
                    </div>
                    <button
                      className="h-12 w-12 rounded-full bg-white/10 text-2xl"
                      aria-label="More"
                      onClick={() => setPickStake(editPick.market, editPick.stake + 1)}
                    >
                      +
                    </button>
                  </div>
                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <Button
                      variant="danger"
                      onClick={() => {
                        removePick(editPick.market);
                        setEditing(null);
                      }}
                    >
                      Remove
                    </Button>
                    <Button onClick={() => setEditing(null)}>Done</Button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </Shell>
  );
}
