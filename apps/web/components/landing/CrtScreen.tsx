'use client';
/** The arcade title screen: isometric logo, pixel props, blinking PRESS START. */
import { useState } from 'react';
import { Pixel } from './Pixel';
import { burst } from './PixelBurst';
import { BALL, COIN, STAR } from './sprites';

export function CrtScreen({ progress }: { progress: number }) {
  // Tap the screen to "insert a coin": purely for fun, the demo is free.
  const [credits, setCredits] = useState(0);
  // Logo drifts up and the prompt fades as the camera pulls back.
  const lift = progress * -24;
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Insert coin (credits: ${credits})`}
      onClick={(e) => {
        setCredits((c) => Math.min(99, c + 1));
        burst(e.clientX, e.clientY);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setCredits((c) => Math.min(99, c + 1));
        }
      }}
      className="crt @container flex h-full w-full cursor-pointer flex-col items-center justify-center rounded-[18px] px-4"
    >
      {/* perspective tunnel rings */}
      <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="absolute rounded-[10px] border border-brand-purple/40"
            style={{
              width: `${92 - i * 16}%`,
              height: `${86 - i * 15}%`,
              opacity: 0.7 - i * 0.12,
              boxShadow: '0 0 18px rgb(139 61 255 / 0.35)',
            }}
          />
        ))}
      </div>
      <div
        className="relative flex flex-col items-center"
        style={{ transform: `translateY(${lift}px)` }}
      >
        <div className="mb-3 flex items-center gap-3">
          <Pixel sprite={STAR} size={18} className="float-y" />
          <span className="brand-text text-[10px] font-bold uppercase tracking-[0.35em] text-brand-purple-soft">
            {credits ? 'Coin accepted' : 'Insert coin'}
          </span>
          <Pixel sprite={STAR} size={18} className="float-y" />
        </div>
        <h1 className="brand-logo lime-text text-center text-[clamp(26px,14cqi,72px)] leading-none">
          Possession
        </h1>
        <div className="mt-4 flex items-center gap-3" style={{ opacity: 1 - progress * 2 }}>
          <Pixel sprite={BALL} size={22} />
          <span className="brand-text blink text-xs font-bold uppercase tracking-[0.3em] text-white">
            Press start · scroll
          </span>
        </div>
      </div>
      <div className="absolute bottom-2 right-3 flex items-center gap-1.5">
        <Pixel sprite={COIN} size={12} />
        <span className="brand-text text-[10px] font-bold tracking-widest text-brand-lime">
          CREDIT {String(credits).padStart(2, '0')}
        </span>
      </div>
    </div>
  );
}
