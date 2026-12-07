'use client';
/**
 * A toy version of the live match: an LED scoreboard and three moments whose prices jump when
 * something happens. Plays on its own; "Fire a moment" triggers the next event right away.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useInView, useReducedMotion } from './hooks';

type Moment = { id: string; label: string; yes: number };
type Beat = {
  minute: number;
  text: string;
  score?: [number, number];
  move: Record<string, number>;
};

const START: Moment[] = [
  { id: 'goals', label: '3+ goals', yes: 42 },
  { id: 'red', label: 'United red card', yes: 18 },
  { id: 'liv', label: 'Liverpool score next', yes: 55 },
];

const BEATS: Beat[] = [
  { minute: 8, text: "🟥 8' Red card, United", move: { red: 99, liv: 64 } },
  { minute: 10, text: "⚽ 10' GOAL! Liverpool", score: [1, 0], move: { goals: 58, liv: 61 } },
  { minute: 34, text: "📐 34' Corner, Liverpool", move: { liv: 66 } },
  { minute: 52, text: "⚽ 52' GOAL! Liverpool", score: [2, 0], move: { goals: 79, liv: 63 } },
  { minute: 71, text: "⚽ 71' GOAL! United", score: [2, 1], move: { goals: 99, liv: 52 } },
];

export function LiveScoreboard() {
  const ref = useRef<HTMLElement>(null);
  const seen = useInView(ref);
  const reduced = useReducedMotion();
  const [i, setI] = useState(-1);
  const [moments, setMoments] = useState(START);
  const [flash, setFlash] = useState<string[]>([]);

  const beat = BEATS[i];
  const score = BEATS.slice(0, i + 1).reduce<[number, number]>((s, b) => b.score ?? s, [0, 0]);

  const fire = useCallback(() => {
    setI((prev) => {
      const next = prev + 1 >= BEATS.length ? -1 : prev + 1;
      if (next === -1) {
        setMoments(START);
        setFlash([]);
      } else {
        const b = BEATS[next]!;
        setMoments((ms) =>
          ms.map((m) => (b.move[m.id] !== undefined ? { ...m, yes: b.move[m.id]! } : m)),
        );
        setFlash(Object.keys(b.move));
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (!seen || reduced) return;
    const t = setInterval(fire, 2600);
    return () => clearInterval(t);
  }, [seen, reduced, fire]);

  return (
    <section
      ref={ref}
      aria-label="How a live match feels"
      className="mx-auto w-full max-w-[440px] px-5 py-14"
    >
      <p className="brand-text text-xs font-bold uppercase tracking-[0.3em] text-brand-purple-soft">
        Level 0 · Watch it move
      </p>
      <h2 className="brand-display chrome-text mt-2 text-[34px]">Every kick moves the price</h2>

      {/* LED scoreboard */}
      <div className="crt mt-6 rounded-[20px] px-5 py-4">
        <div className="relative flex items-center justify-between">
          <span className="brand-display text-lg text-white">LIV</span>
          <span className="brand-logo lime-text text-5xl tabular-nums">
            {score[0]}-{score[1]}
          </span>
          <span className="brand-display text-lg text-white">MUN</span>
        </div>
        <p
          className="brand-text relative mt-2 h-5 text-center text-sm font-bold text-brand-lime"
          aria-live="polite"
        >
          {beat ? beat.text : 'Kick-off'}
        </p>
      </div>

      <ul className="mt-4 flex flex-col gap-2">
        {moments.map((m) => (
          <li
            key={m.id}
            className="glass-clip px-4 py-3"
            style={{
              ['--edge' as string]: flash.includes(m.id)
                ? 'var(--color-brand-lime)'
                : 'var(--color-brand-purple)',
            }}
          >
            <div className="flex items-baseline justify-between">
              <span className="brand-text font-bold">{m.label}</span>
              <span className="brand-display text-xl text-brand-lime tabular-nums">{m.yes}%</span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden bg-white/10">
              <div
                className="h-full bg-[repeating-linear-gradient(90deg,var(--color-brand-lime)_0_8px,transparent_8px_10px)] transition-[width] duration-700"
                style={{ width: `${m.yes}%` }}
              />
            </div>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={fire}
        className="brand-display mt-4 w-full border-2 border-brand-purple bg-brand-purple/20 py-3 text-sm tracking-widest text-white active:translate-y-0.5"
      >
        ▶ Fire a moment
      </button>
    </section>
  );
}
