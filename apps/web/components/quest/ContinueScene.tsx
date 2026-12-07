'use client';
/** Closing shot: a "CONTINUE?" countdown on a front-on cabinet, with the final CTAs. */
import { useEffect, useRef, useState } from 'react';
import { useTryDemo } from '../Landing';
import { useInView } from '../landing/hooks';
import { Cabinet } from './Cabinet';

export function ContinueScene() {
  const ref = useRef<HTMLElement>(null);
  const seen = useInView(ref, 0.35);
  const { busy, tryDemo, connect } = useTryDemo();
  const [count, setCount] = useState(9);
  useEffect(() => {
    if (!seen) return;
    const id = setInterval(() => setCount((c) => (c <= 0 ? 9 : c - 1)), 1000);
    return () => clearInterval(id);
  }, [seen]);

  return (
    <section ref={ref} id="continue" className="relative overflow-hidden px-6 pb-28 pt-24 text-center">
      <div aria-hidden className="glow-blob glow-black blob-drift left-1/2 top-[20%] h-[70vmin] w-[90vmin] -translate-x-1/2" />
      <div aria-hidden className="glow-blob glow-black left-[60%] top-[40%] h-[40vmin] w-[40vmin]" />
      <div className="relative grid place-items-center">
        <Cabinet
          width="clamp(170px, 18vw, 230px)"
          yaw={0}
          pitch={3}
          onStart={tryDemo}
          screen={
            <div className="scanlines @container absolute inset-0 flex flex-col items-center justify-center bg-[#0d0820]">
              <p className="brand-display text-[11cqi] text-white">Continue?</p>
              <p className="brand-display mt-[4%] text-[34cqi] leading-none text-brand-lime">{count}</p>
              <p className="brand-text blink mt-[4%] text-[5cqi] font-bold text-white/70">Press start</p>
            </div>
          }
        />
      </div>
      <h2 className="q-h1 relative mx-auto mt-12 max-w-[16ch] text-[clamp(32px,5vw,68px)] text-white">
        Don&apos;t bet on the match. Own it.
      </h2>
      <div className="relative mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <button type="button" className="pill pill-lime w-full max-w-[280px] sm:w-auto" onClick={tryDemo} disabled={!!busy}>
          {busy === 'demo' ? 'Setting you up…' : 'Try the demo'}
        </button>
        <button type="button" className="pill pill-line w-full max-w-[280px] sm:w-auto" onClick={connect} disabled={!!busy}>
          Connect wallet
        </button>
      </div>
    </section>
  );
}
