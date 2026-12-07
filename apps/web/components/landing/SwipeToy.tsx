'use client';
/** Try the swipe before you start: drag cards right to Back, left to Fade. Nothing on-chain. */
import { useRef, useState } from 'react';
import { SquadBubbles, type ToyPick } from './SquadBubbles';

const CARDS = [
  { id: 'a', emoji: '⚽', label: 'Liverpool score 2+' },
  { id: 'b', emoji: '🟥', label: 'United red card' },
  { id: 'c', emoji: '🔥', label: '3+ goals' },
  { id: 'd', emoji: '🧤', label: 'United clean sheet' },
  { id: 'e', emoji: '📐', label: '10+ corners' },
];

export function SwipeToy() {
  const [deck, setDeck] = useState(CARDS);
  const [picks, setPicks] = useState<ToyPick[]>([]);
  const [dx, setDx] = useState(0);
  const start = useRef<number | null>(null);
  const top = deck[0];

  const decide = (side: 'back' | 'fade') => {
    if (!top) return;
    navigator.vibrate?.(12);
    setPicks((p) => [...p, { id: top.id, label: top.label, side }]);
    setDeck((d) => d.slice(1));
    setDx(0);
  };

  return (
    <section aria-label="Try the swipe" className="mx-auto w-full max-w-[440px] px-5 py-14">
      <p className="brand-text text-xs font-bold uppercase tracking-[0.3em] text-brand-purple-soft">
        Practice round
      </p>
      <h2 className="brand-display chrome-text mt-2 text-[34px]">Swipe your squad</h2>

      <div className="relative mt-6 h-[210px] select-none" style={{ touchAction: 'pan-y' }}>
        {top ? (
          <>
            {deck[1] && (
              <div className="glass-clip absolute inset-0 translate-y-3 scale-95 opacity-50" />
            )}
            <div
              role="group"
              aria-label={`${top.label}. Drag right to back, left to fade.`}
              onPointerDown={(e) => {
                (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
                start.current = e.clientX;
              }}
              onPointerMove={(e) => start.current !== null && setDx(e.clientX - start.current)}
              onPointerUp={() => {
                start.current = null;
                if (dx > 80) decide('back');
                else if (dx < -80) decide('fade');
                else setDx(0);
              }}
              className="glass-clip absolute inset-0 flex cursor-grab flex-col items-center justify-center gap-2 bg-gradient-to-b from-brand-purple/30 to-black/40"
              style={{
                ['--edge' as string]:
                  dx > 30
                    ? 'var(--color-brand-lime)'
                    : dx < -30
                      ? '#ff5470'
                      : 'var(--color-brand-purple)',
                transform: `translateX(${dx}px) rotate(${dx / 16}deg)`,
                transition: start.current === null ? 'transform 0.2s ease-out' : 'none',
              }}
            >
              <span className="text-5xl">{top.emoji}</span>
              <span className="brand-display text-center text-2xl">{top.label}</span>
              <span className="brand-text text-xs font-bold uppercase tracking-widest text-white/50">
                {dx > 30 ? 'Back ✓' : dx < -30 ? 'Fade ✕' : '← fade · back →'}
              </span>
            </div>
          </>
        ) : (
          <div className="glass-clip grid h-full place-items-center text-center">
            <div>
              <p className="brand-display lime-text text-3xl">Squad full</p>
              <button
                type="button"
                onClick={() => {
                  setDeck(CARDS);
                  setPicks([]);
                }}
                className="brand-text mt-2 text-sm font-bold text-brand-purple-soft underline"
              >
                Shuffle again
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={!top}
          onClick={() => decide('fade')}
          className="brand-display border-2 border-brand-purple bg-brand-purple/20 py-3 text-sm tracking-widest disabled:opacity-40"
        >
          ✕ Fade
        </button>
        <button
          type="button"
          disabled={!top}
          onClick={() => decide('back')}
          className="brand-display border-2 border-brand-lime bg-brand-lime/15 py-3 text-sm tracking-widest text-brand-lime disabled:opacity-40"
        >
          ✓ Back
        </button>
      </div>

      <SquadBubbles picks={picks} onPop={(id) => setPicks((p) => p.filter((x) => x.id !== id))} />
    </section>
  );
}
