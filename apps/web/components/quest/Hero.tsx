'use client';
/** Big headline, a giant PRESS START leaning in from both sides of a small glowing cabinet, and the CTAs. */
import { useTryDemo } from '../Landing';
import { Cabinet } from './Cabinet';
import { Tunnel } from './Tunnel';

export function Hero() {
  const { busy, tryDemo, connect } = useTryDemo();
  return (
    <section id="hero" className="relative overflow-hidden px-5 pb-24 pt-28 text-center">
      <div aria-hidden className="glow-blob glow-purple left-1/2 top-[38%] h-[60vmin] w-[90vmin] -translate-x-1/2" />
      <h2 className="q-h1 mx-auto max-w-[14ch] text-[clamp(34px,6.4vw,88px)] text-white">
        The Football prediction market that makes every minute count
      </h2>

      <div className="relative mx-auto my-[7vw] flex max-w-6xl items-center justify-center gap-[2vw]">
        <span aria-hidden className="press-word press-l text-[clamp(34px,8vw,128px)]">
          Press
        </span>
        <Cabinet
          width="clamp(92px, 13vw, 170px)"
          yaw={0}
          pitch={2}
          screen={<Tunnel />}
          onStart={tryDemo}
          className="relative z-10 shrink-0"
        />
        <span aria-hidden className="press-word press-r text-[clamp(34px,8vw,128px)]">
          Start
        </span>
      </div>

      <p className="brand-text mx-auto mt-10 max-w-[46ch] text-base leading-relaxed text-white/75 md:text-lg">
        Possession turns a match into live moments you can own. Pick a slip of up to five, lock it in
        one Solana transaction, and watch its value move with every goal, card and minute.
      </p>
      <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <button type="button" className="pill pill-fill w-full max-w-[280px] sm:w-auto" onClick={tryDemo} disabled={!!busy}>
          {busy === 'demo' ? 'Setting you up…' : 'Kick off'}
        </button>
        <button type="button" className="pill pill-line w-full max-w-[280px] sm:w-auto" onClick={connect} disabled={!!busy}>
          Connect wallet
        </button>
      </div>
      <p className="brand-text mt-4 text-xs text-white/45">Devnet play money. No signup.</p>
    </section>
  );
}
