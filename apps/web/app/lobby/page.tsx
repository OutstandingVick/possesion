'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, ConnBanner, Shell, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { clock, ngn, usd } from '@/lib/format';
import { useHydrated, useNow } from '@/lib/hooks';
import { TEAMS } from '@/lib/markets';
import { useGame } from '@/store/game';

const STAKES = [10, 20, 50, 80];

export default function Lobby() {
  const router = useRouter();
  const hydrated = useHydrated();
  const demo = useGame((s) => s.demo);
  const stake = useGame((s) => s.stakeUsd);
  const setStake = useGame((s) => s.setStake);
  const usdc = useGame((s) => s.usdc);
  const pubkey = useGame((s) => s.pubkey);
  const squad = useGame((s) => s.squad);
  const now = useNow();
  const [starting, setStarting] = useState(false);

  const phase = demo?.phase ?? 'idle';
  const toKickoff = demo?.kickoffAt ? demo.kickoffAt - now : null;
  const cutoff = demo?.joinCutoff ?? 15;
  const canJoin = phase === 'lobby' || (phase === 'live' && (demo?.minute ?? 0) < cutoff);
  const toNext = demo?.nextRunAt ? Math.max(0, demo.nextRunAt - now) : null;
  const fresh = async (force = false, fromMinute = 0) => {
    setStarting(true);
    try {
      useGame.getState().setDemo(await api.startDemoMatch(force, fromMinute));
    } catch (err) {
      useGame.getState().toast({ kind: 'error', text: String((err as Error).message) });
    } finally {
      setStarting(false);
    }
  };

  const invite = async () => {
    const url = window.location.origin;
    const text = 'Join my Possession match — build a squad before the cutoff';
    try {
      if (navigator.share) await navigator.share({ title: 'Possession', text, url });
      else {
        await navigator.clipboard.writeText(url);
        useGame.getState().toast({ kind: 'info', text: 'Link copied — send it to a friend' });
      }
    } catch {
      /* share sheet dismissed */
    }
  };

  if (!hydrated)
    return (
      <Shell back="/" title="Match lobby">
        <Spinner />
      </Shell>
    );

  return (
    <Shell back="/" title="Match lobby">
      <ConnBanner />
      {/* Fixture card */}
      <section className="pitch-bg overflow-hidden rounded-[28px] border border-white/10 p-5">
        <p className="text-center text-xs font-bold uppercase tracking-[0.2em] text-white/60">
          Premier League · Anfield
        </p>
        <div className="mt-4 flex items-center justify-between">
          <Crest short={TEAMS.home.short} name={TEAMS.home.name} tone="bg-red-600" />
          <span className="font-display text-3xl font-extrabold text-white/50">VS</span>
          <Crest short={TEAMS.away.short} name={TEAMS.away.name} tone="bg-red-900" />
        </div>
        <div className="mt-5 rounded-2xl bg-ink/60 p-4 text-center">
          {phase === 'preparing' && (
            <>
              <p className="text-xs uppercase tracking-widest text-white/60">
                Setting up a fresh match
              </p>
              <p className="font-display mt-1 text-2xl font-extrabold">
                <span className="animate-spin-slow mr-2">⚽</span>
                {demo?.step || 'Preparing…'}
              </p>
            </>
          )}
          {phase === 'lobby' && toKickoff !== null && (
            <>
              <p className="text-xs uppercase tracking-widest text-white/60">Kick-off in</p>
              <p className="font-display text-6xl font-extrabold tabular-nums text-lime">
                {clock(toKickoff)}
              </p>
              <p className="text-xs text-white/50">
                Replay at {demo?.speed}× speed ·{' '}
                {demo?.fromMinute
                  ? `from ${demo.fromMinute}'`
                  : `90 min ≈ ${Math.round((90 * 60) / (demo?.speed ?? 25) / 60)} min`}
              </p>
            </>
          )}
          {phase === 'live' && (
            <>
              <p className="text-xs uppercase tracking-widest text-white/60">Match is</p>
              <p className="font-display flex items-center justify-center gap-2 text-5xl font-extrabold text-down">
                <span className="live-dot h-3 w-3 rounded-full bg-down" /> LIVE {demo?.minute}&apos;
              </p>
              <p className="mt-1 text-xs text-white/60">
                {canJoin
                  ? `Jump in — squads lock at ${cutoff}'`
                  : `Squads locked at ${cutoff}' · watch along or wait for the next match`}
              </p>
            </>
          )}
          {(phase === 'idle' || phase === 'fullTime' || phase === 'error') && (
            <>
              {toNext !== null && phase === 'fullTime' && (
                <p className="font-display text-2xl font-extrabold text-lime">
                  Next match starts in {Math.ceil(toNext / 1000)}s
                </p>
              )}
              <p className="text-sm text-white/70">
                {phase === 'fullTime'
                  ? 'That match is over.'
                  : phase === 'error'
                    ? `Setup failed: ${demo?.error}`
                    : 'No match running.'}
              </p>
              <Button
                className="mt-3 w-full"
                onClick={() => fresh(phase === 'error')}
                disabled={starting}
              >
                {starting ? 'Starting…' : 'Start a fresh match'}
              </Button>
              <button
                className="mt-2 w-full text-sm text-lime/90 disabled:opacity-40"
                onClick={() => fresh(phase === 'error', 55)}
                disabled={starting}
              >
                Short on time? Jump to 60&apos; →
              </button>
            </>
          )}
        </div>
      </section>

      {/* Who's here + invite */}
      <section className="mt-3 flex items-center justify-between rounded-2xl bg-white/[0.05] px-4 py-3">
        <p className="text-sm text-white/75">
          <span className="font-display text-xl font-extrabold text-lime">
            {Math.max(1, demo?.watching ?? 1)}
          </span>{' '}
          {Math.max(1, demo?.watching ?? 1) === 1 ? 'player here' : 'players here'}
          {demo?.squads ? ` · ${demo.squads} squad${demo.squads === 1 ? '' : 's'} locked` : ''}
        </p>
        <button
          onClick={invite}
          className="rounded-full border border-lime/50 px-3 py-1.5 text-xs font-bold text-lime active:scale-95"
        >
          Invite a friend
        </button>
      </section>

      {/* Stake picker */}
      <section className="mt-5">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-2xl font-extrabold">Your stake</h2>
          {pubkey && <span className="text-xs text-white/50">Balance {usd(usdc)}</span>}
        </div>
        <div className="mt-3 grid grid-cols-4 gap-2">
          {STAKES.map((s) => (
            <button
              key={s}
              onClick={() => setStake(s)}
              aria-pressed={stake === s}
              className={`flex flex-col items-center rounded-2xl border py-3 transition active:scale-95 ${
                stake === s ? 'border-lime bg-lime/15 text-lime' : 'border-white/10 bg-white/[0.04]'
              }`}
            >
              <span className="font-display text-lg font-extrabold leading-none">{ngn(s)}</span>
              <span className="mt-1 text-[11px] text-white/55">{usd(s, 0)}</span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-white/45">
          Demo rate {ngn(1)} = $1. Split evenly across your picks; tweak each later.
        </p>
      </section>

      <div className="mt-auto flex flex-col gap-3 pt-6">
        {!pubkey && (
          <Link href="/" className="text-center text-sm text-lime">
            Get a demo wallet first →
          </Link>
        )}
        {squad && (phase === 'live' || phase === 'fullTime') ? (
          <Button onClick={() => router.push(phase === 'fullTime' ? '/result' : '/live')}>
            {phase === 'fullTime' ? 'See your result' : 'Back to your squad'}
          </Button>
        ) : (
          <Button onClick={() => router.push('/build')} disabled={!pubkey || !canJoin}>
            Build your squad
          </Button>
        )}
        <Link href="/leaderboard" className="text-center text-sm text-white/55">
          Leaderboard
        </Link>
      </div>
    </Shell>
  );
}

function Crest({ short, name, tone }: { short: string; name: string; tone: string }) {
  return (
    <div className="flex w-28 flex-col items-center gap-2 text-center">
      <span
        className={`grid h-16 w-16 place-items-center rounded-full ${tone} font-display text-xl font-extrabold ring-4 ring-white/15`}
      >
        {short}
      </span>
      <span className="font-display text-lg font-extrabold leading-tight">{name}</span>
    </div>
  );
}
