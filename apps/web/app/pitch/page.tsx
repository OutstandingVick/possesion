'use client';
import { IconBallFootball, IconUserPlus } from '@tabler/icons-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { requestWallet } from '@/components/Providers';
import { Button, Shell, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { backendConfigured } from '@/lib/config';
import { useDemoWallet } from '@/lib/demo-wallet';
import { clock, ngn, usd } from '@/lib/format';
import { useHydrated, useNow, useOffline } from '@/lib/hooks';
import { canBuild, pitchState, type PitchState } from '@/lib/match-state';
import { TEAMS } from '@/lib/markets';
import { useGame } from '@/store/game';

const STAKES = [10, 20, 50, 80];

export default function PitchPage() {
  return (
    <Suspense
      fallback={
        <Shell back="/" title="The pitch">
          <Spinner />
        </Shell>
      }
    >
      <Pitch />
    </Suspense>
  );
}

function Pitch() {
  const router = useRouter();
  const params = useSearchParams();
  const hydrated = useHydrated();
  const demo = useGame((s) => s.demo);
  const stake = useGame((s) => s.stakeUsd);
  const setStake = useGame((s) => s.setStake);
  const usdc = useGame((s) => s.usdc);
  const pubkey = useGame((s) => s.pubkey);
  const funded = useGame((s) => s.funded);
  const walletKind = useGame((s) => s.walletKind);
  const squad = useGame((s) => s.squad);
  const lastMatch = useGame((s) => s.lastMatch);
  const now = useNow();
  const offline = useOffline();
  const wallet = useDemoWallet();
  const [starting, setStarting] = useState(false);

  const cutoff = demo?.joinCutoff ?? 30;
  const state = pitchState({ offline, phase: demo?.phase, minute: demo?.minute ?? 0, cutoff });
  const toKickoff = demo?.kickoffAt ? Math.max(0, demo.kickoffAt - now) : null;
  const toNext = demo?.nextRunAt ? Math.max(0, demo.nextRunAt - now) : null;
  // A real wallet is ready once connected; a demo burner once the faucet has paid it.
  const hasWallet = Boolean(pubkey) && (walletKind === 'wallet' || funded);

  const fresh = async () => {
    setStarting(true);
    try {
      useGame.getState().setDemo(await api.startDemoMatch(demo?.phase === 'error'));
    } catch (err) {
      useGame.getState().toast({ kind: 'error', text: String((err as Error).message) });
    } finally {
      setStarting(false);
    }
  };

  const getDemoWallet = async () => {
    if (!(await wallet.start())) return;
    // Nothing running yet? Start one so the stranger lands straight in a lobby.
    const phase = useGame.getState().demo?.phase;
    if (!phase || phase === 'idle' || phase === 'error' || phase === 'fullTime') void fresh();
  };

  // Landing "Kick off" arrives with ?demo=1: run the wallet flow straight away, once.
  const auto = useRef(false);
  useEffect(() => {
    if (!hydrated || auto.current || params.get('demo') !== '1') return;
    auto.current = true;
    router.replace('/pitch');
    if (!hasWallet && backendConfigured) void getDemoWallet();
    else if (hasWallet && (!demo || demo.phase === 'idle' || demo.phase === 'fullTime')) void fresh();
  }, [hydrated]);

  const invite = async () => {
    const url = window.location.origin;
    const text = 'Join my Possession match — build a slip before the cutoff';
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
      <Shell back="/" title="The pitch">
        <Spinner />
      </Shell>
    );

  const message = stateMessage(state, {
    step: demo?.phase === 'preparing' ? demo.step || 'Setting up a fresh match…' : null,
    cutoff,
    minute: demo?.minute ?? 0,
    configured: backendConfigured,
  });

  // Exactly one primary action, picked from the state (and whether you can play yet).
  const cta = (() => {
    if (state === 'offline')
      return backendConfigured
        ? { label: 'Retry', onClick: () => useGame.getState().retryConn() }
        : { label: 'Backend not configured', disabled: true };
    if (squad && lastMatch)
      return { label: 'Claim your last result', onClick: () => router.push('/result') };
    if (squad && state === 'full-time')
      return { label: 'See your result', onClick: () => router.push('/result') };
    if (squad && (state === 'live-open' || state === 'live-locked'))
      return { label: 'Back to your slip', onClick: () => router.push('/live') };
    if (!hasWallet)
      return {
        label:
          wallet.step === 'creating'
            ? 'Creating your wallet…'
            : wallet.step === 'funding'
              ? 'Funding with 100 pUSDC…'
              : wallet.step === 'error'
                ? 'Try again'
                : 'Get a demo wallet',
        onClick: getDemoWallet,
        disabled: wallet.busy,
      };
    if (state === 'idle' || state === 'full-time')
      return { label: starting ? 'Starting…' : 'Start a fresh match', onClick: fresh, disabled: starting };
    if (state === 'live-locked') return { label: 'Watch live', onClick: () => router.push('/live') };
    return { label: 'Build your slip', onClick: () => router.push('/build') };
  })();

  const showStake = state !== 'offline' && canBuild(state) && hasWallet && !squad;

  return (
    <Shell back="/" title="The pitch">
      {/* Fixture card: the scoreboard and the one message for this state */}
      <section className="glass cut-lg edge-lime overflow-hidden p-5" data-state={state}>
        <p className="mono-label text-center">Premier League · Anfield</p>
        <div className="mt-4 flex items-center justify-between">
          <Crest short={TEAMS.home.short} name={TEAMS.home.name} src={TEAMS.home.crest} />
          <span className="chrome-head text-3xl">VS</span>
          <Crest short={TEAMS.away.short} name={TEAMS.away.name} src={TEAMS.away.crest} />
        </div>
        <div className="mt-5 rounded-2xl bg-black/50 p-4 text-center ring-1 ring-inset ring-white/5">
          {state === 'lobby' && demo?.phase === 'preparing' && (
            <p className="font-display text-2xl font-extrabold">
              <IconBallFootball size={26} className="animate-spin-slow mr-2 inline align-[-0.1em]" aria-hidden />
              Warming up
            </p>
          )}
          {state === 'lobby' && demo?.phase === 'lobby' && toKickoff !== null && (
            <p className="pixel-num text-6xl text-lime">{clock(toKickoff)}</p>
          )}
          {(state === 'live-open' || state === 'live-locked') && (
            <p className="pixel-num flex items-center justify-center gap-2 text-5xl text-down">
              <span className="live-dot h-3 w-3 rounded-full bg-down" /> LIVE {demo?.minute}&apos;
            </p>
          )}
          {state === 'full-time' && toNext !== null && (
            <p className="pixel-num text-2xl text-lime">Next match in {Math.ceil(toNext / 1000)}s</p>
          )}
          <p role="status" className="mt-2 text-sm text-white/75">
            {message}
          </p>
        </div>
      </section>

      {state !== 'offline' && (
        <section className="glass cut-sm edge-cyan mt-3 flex items-center justify-between px-4 py-3">
          <p className="text-sm text-white/75">
            <span className="pixel-num mr-1 text-xl text-lime">
              {Math.max(1, demo?.watching ?? 1)}
            </span>{' '}
            {Math.max(1, demo?.watching ?? 1) === 1 ? 'player here' : 'players here'}
          </p>
          <button onClick={invite} className="tag tag-lime !py-1.5 active:scale-95">
            <IconUserPlus size={13} aria-hidden /> Invite a friend
          </button>
        </section>
      )}

      {showStake && (
        <section className="mt-5">
          <div className="flex items-baseline justify-between">
            <h2 className="chrome-head text-xl">Your stake</h2>
            <span className="mono-label">Balance {usd(usdc)}</span>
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
      )}

      <div className="mt-auto flex flex-col gap-3 pt-6">
        {wallet.error && !hasWallet && (
          <p role="alert" className="text-center text-sm text-down">
            {wallet.error}
          </p>
        )}
        <Button onClick={cta.onClick} disabled={cta.disabled}>
          {cta.label}
        </Button>
        {!hasWallet && state !== 'offline' && (
          <button
            type="button"
            onClick={() => requestWallet()}
            className="text-center text-sm text-white/70 underline underline-offset-4"
          >
            or connect your own wallet
          </button>
        )}
      </div>
    </Shell>
  );
}

function stateMessage(
  state: PitchState,
  o: { step: string | null; cutoff: number; minute: number; configured: boolean },
): string {
  switch (state) {
    case 'offline':
      return o.configured
        ? 'Market offline — try again shortly.'
        : 'Backend not configured for this build.';
    case 'idle':
      return 'No match running. Start one — it kicks off in seconds.';
    case 'lobby':
      return o.step ?? `Kick-off soon. Slips stay open until ${o.cutoff}'.`;
    case 'live-open':
      return `Jump in — slips lock at ${o.cutoff}'.`;
    case 'live-locked':
      return `Slips locked at ${o.cutoff}'. Watch along; a fresh match follows full time.`;
    case 'full-time':
      return 'Full time. That match is over.';
  }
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
