'use client';
/** Three "levels" of the game as glass arcade cards that pop in one by one. */
import { useRef } from 'react';
import { Pixel, type Sprite } from './Pixel';
import { ARROW_UP, BOOT, COIN } from './sprites';
import { useInView } from './hooks';

const LEVELS: { n: string; title: string; body: string; sprite: Sprite; edge: string }[] = [
  {
    n: '01',
    title: 'Pick',
    body: 'Swipe up to five match moments. Back the ones you believe in, fade the rest.',
    sprite: BOOT,
    edge: 'var(--color-brand-lime)',
  },
  {
    n: '02',
    title: 'Lock',
    body: 'Your stake splits across your picks in one Solana transaction. Under a cent in fees.',
    sprite: COIN,
    edge: 'var(--color-brand-purple)',
  },
  {
    n: '03',
    title: 'Cash out',
    body: 'Goals, cards and the clock move your squad live. Sell a player any time or ride to full time.',
    sprite: ARROW_UP,
    edge: 'var(--color-brand-purple-soft)',
  },
];

export function HowItPlays() {
  const ref = useRef<HTMLElement>(null);
  const seen = useInView(ref, 0.15);
  return (
    <section ref={ref} aria-label="How to play" className="mx-auto w-full max-w-[440px] px-5 py-14 lg:max-w-5xl">
      <p className="brand-text text-xs font-bold uppercase tracking-[0.3em] text-brand-purple-soft">
        How to play
      </p>
      <h2 className="brand-display chrome-text mt-2 text-[34px]">Three levels. One match.</h2>
      <ol className="mt-6 flex flex-col gap-3 lg:grid lg:grid-cols-3">
        {LEVELS.map((l, i) => (
          <li
            key={l.n}
            className="glass-clip flex items-center gap-4 p-4 transition-all duration-500 lg:flex-col lg:items-start lg:p-6"
            style={{
              ['--edge' as string]: l.edge,
              opacity: seen ? 1 : 0,
              transform: seen ? 'none' : 'translateY(24px)',
              transitionDelay: `${i * 140}ms`,
            }}
          >
            <div className="grid h-16 w-16 shrink-0 place-items-center bg-black/50">
              <Pixel sprite={l.sprite} size={40} />
            </div>
            <div>
              <p className="brand-text text-[11px] font-bold uppercase tracking-[0.3em] text-white/50">
                Level {l.n}
              </p>
              <p className="brand-display text-2xl" style={{ color: l.edge }}>
                {l.title}
              </p>
              <p className="brand-text mt-1 text-sm text-white/70">{l.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
