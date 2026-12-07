'use client';
import { IconArrowRight, IconBallFootball, IconUserPlus } from '@tabler/icons-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { MascotSays } from '@/components/Mascot';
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
  const lastMatch = useGame((s) => s.lastMatch);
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
      <section className="glass cut-lg edge-lime overflow-hidden p-5">
        <p className="mono-label text-center">Premier League · Anfield</p>
        <div className="mt-4 flex items-center justify-between">
          <Crest short={TEAMS.home.short} name={TEAMS.home.name} src={TEAMS.home.crest} />
          <span className="chrome-head text-3xl">VS</span>
          <Crest short={TEAMS.away.short} name={TEAMS.away.name} src={TEAMS.away.crest} />
        </div>
        <div className="mt-5 rounded-2xl bg-black/50 p-4 text-center ring-1 ring-inset ring-white/5">
          {phase === 'preparing' && (
            <>
              <p className="mono-label">Setting up a fresh match</p>
              <p className="font-display mt-1 text-2xl font-extrabold">
                <IconBallFootball size={26} className="animate-spin-slow mr-2 inline align-[-0.1em]" aria-hidden />
                {demo?.step || 'Preparing…'}
              </p>
            </>
          )}
          {phase === 'lobby' && toKickoff !== null && (
            <>
              <p className="mono-label">Kick-off in</p>
              <p className="pixel-num mt-2 text-6xl text-lime">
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
              <p className="mono-label">Match is</p>
              <p className="pixel-num mt-2 flex items-center justify-center gap-2 text-5xl text-down">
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
                <p className="pixel-num text-2xl text-lime">
                  Next match in {Math.ceil(toNext / 1000)}s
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
                Short on time? Jump to 60&apos; <IconArrowRight size={14} className="inline align-[-0.15em]" aria-hidden />
              </button>
            </>
          )}
        </div>
      </section>

      {/* Who's here + invite */}
      <section className="glass cut-sm edge-cyan mt-3 flex items-center justify-between px-4 py-3">
        <p className="text-sm text-white/75">
          <span className="pixel-num mr-1 text-xl text-lime">
            {Math.max(1, demo?.watching ?? 1)}
          </span>{' '}
          {Math.max(1, demo?.watching ?? 1) === 1 ? 'player here' : 'players here'}
          {demo?.squads ? ` · ${demo.squads} squad${demo.squads === 1 ? '' : 's'} locked` : ''}
        </p>
        <button
          onClick={invite}
          className="tag tag-lime !py-1.5 active:scale-95"
        >
          <IconUserPlus size={13} aria-hidden /> Invite a friend
        </button>
      </section>

      {/* Stake picker */}
      <section className="mt-5">
        <div className="flex items-baseline justify-between">
          <h2 className="chrome-head text-xl">Your stake</h2>
          {pubkey && <span className="mono-label">Balance {usd(usdc)}</span>}
        </div>
        <div className="mt-3 grid grid-cols-4 gap-2">
          {STAKES.map((s) => (
            <button
              key={s}
              onClick={() => setStake(s)}
              aria-pressed={stake === s}
              className={`glass cut-sm flex flex-col items-center py-3 transition active:scale-95 ${
                stake === s ? 'edge-lime !bg-lime/15 text-lime' : ''
              }`}
            >
              <span className="pixel-num text-[13px]">{ngn(s)}</span>
              <span className="mt-1 font-mono text-[10px] text-white/55">{usd(s, 0)}</span>
            </button>
          ))}
        </div>
        <p className="mt-2 font-mono text-[11px] text-white/45">
          Demo rate {ngn(1)} = $1. Split evenly across your picks; tweak each later.
        </p>
      </section>

      <div className="mt-5">
        <MascotSays>
          {canJoin
            ? 'Back a moment you believe in, fade one you don’t. Five picks max.'
            : 'Squads are locked for this one. Watch along, the next match is on its way.'}
        </MascotSays>
      </div>

      <div className="mt-auto flex flex-col gap-3 pt-6">
        {!pubkey && (
          <Link href="/" className="text-center text-sm text-lime">
            Get a demo wallet first <IconArrowRight size={14} className="inline align-[-0.15em]" aria-hidden />
          </Link>
        )}
        {squad && lastMatch && (
          <Link
            href="/result"
            className="glass cut-sm edge-lime py-3 text-center text-sm font-semibold text-lime"
          >
            Your last match has a result to claim <IconArrowRight size={14} className="inline align-[-0.15em]" aria-hidden />
          </Link>
        )}
        {squad && !lastMatch && (phase === 'live' || phase === 'fullTime') ? (
          <Button onClick={() => router.push(phase === 'fullTime' ? '/result' : '/live')}>
            {phase === 'fullTime' ? 'See your result' : 'Back to your squad'}
          </Button>
        ) : (
          <Button onClick={() => router.push('/build')} disabled={!pubkey || !canJoin}>
            Build your squad
          </Button>
        )}
      </div>
    </Shell>
  );
}

function Crest({ short, name, src }: { short: string; name: string; src: string }) {
  return (
    <div className="flex w-28 flex-col items-center gap-2 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={`${name} crest`}
        title={short}
        width={64}
        height={64}
        className="h-16 w-16 object-contain drop-shadow-[0_0_16px_rgb(232_54_79/0.45)]"
      />
      <span className="font-display text-sm leading-tight">{name}</span>
    </div>
  );
}
