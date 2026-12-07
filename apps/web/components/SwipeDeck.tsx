'use client';
/** TikTok-style vertical card feed: swipe right = Back (YES), left = Fade (NO), up = skip. */
import { useRef, useState } from 'react';
import { implied } from '@/lib/format';
import { marketCopy, type Market, type Side } from '@/lib/markets';

const THRESHOLD = 90;

export function MarketCard({ m, dx = 0, dy = 0 }: { m: Market; dx?: number; dy?: number }) {
  const c = marketCopy(m);
  const yes = Math.round(m.yesPrice * 100);
  const hint = dx > 30 ? 'back' : dx < -30 ? 'fade' : dy < -30 ? 'skip' : null;
  return (
    <div
      className={`glass cut-lg relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#120f1c]/90 p-6 shadow-2xl ${
        hint === 'back' ? 'edge-lime' : hint === 'fade' ? 'edge-down' : 'edge-purple'
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="mono-label">Moment #{m.marketId}</span>
        <span className={`tag ${m.count > 0 ? 'tag-lime' : 'tag-purple'}`}>
          {m.count > 0 ? `${m.count} so far` : 'Live market'}
        </span>
      </div>
      <div>
        <div className="text-6xl">{c.emoji}</div>
        <h2 className="chrome-head mt-3 text-[30px]">{c.title}</h2>
      </div>
      <div>
        <div className="mb-2 flex justify-between">
          <span className="pixel-num text-xl text-lime">YES {implied(m.yesPrice)}</span>
          <span className="pixel-num text-xl text-brand-purple-soft">NO {implied(m.noPrice)}</span>
        </div>
        {/* segmented odds bar */}
        <div className="flex gap-[3px]" aria-hidden>
          {Array.from({ length: 20 }, (_, i) => (
            <span
              key={i}
              className={`h-3 flex-1 rounded-[2px] transition-colors duration-500 ${
                i < Math.round(yes / 5) ? 'bg-lime shadow-[0_0_6px_rgb(242_255_73/0.6)]' : 'bg-brand-purple/50'
              }`}
            />
          ))}
        </div>
        <div className="mono-label mt-4 grid grid-cols-3 text-center !text-[10px]">
          <span>← Fade (No)</span>
          <span>↑ Skip</span>
          <span>Back (Yes) →</span>
        </div>
      </div>
      {hint && (
        <div
          className={`font-display pointer-events-none absolute left-1/2 top-1/3 -translate-x-1/2 -rotate-12 rounded-xl border-4 px-4 py-1 text-5xl font-black ${
            hint === 'back'
              ? 'border-lime text-lime'
              : hint === 'fade'
                ? 'border-down text-down'
                : 'border-white text-white'
          }`}
        >
          {hint === 'back' ? 'BACK' : hint === 'fade' ? 'FADE' : 'SKIP'}
        </div>
      )}
    </div>
  );
}

export function SwipeDeck({
  cards,
  onPick,
  onSkip,
  disabled,
}: {
  cards: Market[];
  onPick: (m: Market, side: Side) => void;
  onSkip: (m: Market) => void;
  disabled?: boolean;
}) {
  const [drag, setDrag] = useState({ dx: 0, dy: 0, active: false });
  const [fly, setFly] = useState<null | { dx: number; dy: number }>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const top = cards[0];

  const commit = (dir: 'back' | 'fade' | 'skip') => {
    if (!top || fly) return;
    const to =
      dir === 'back'
        ? { dx: 600, dy: 40 }
        : dir === 'fade'
          ? { dx: -600, dy: 40 }
          : { dx: 0, dy: -900 };
    setFly(to);
    navigator.vibrate?.(12);
    setTimeout(() => {
      if (dir === 'skip') onSkip(top);
      else onPick(top, dir === 'back' ? 'yes' : 'no');
      setFly(null);
      setDrag({ dx: 0, dy: 0, active: false });
    }, 220);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (disabled || fly) return;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    start.current = { x: e.clientX, y: e.clientY };
    setDrag({ dx: 0, dy: 0, active: true });
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!start.current) return;
    setDrag({ dx: e.clientX - start.current.x, dy: e.clientY - start.current.y, active: true });
  };
  const onPointerUp = () => {
    if (!start.current) return;
    start.current = null;
    const { dx, dy } = drag;
    if (dx > THRESHOLD) commit('back');
    else if (dx < -THRESHOLD) commit('fade');
    else if (dy < -THRESHOLD && Math.abs(dx) < THRESHOLD) commit('skip');
    else setDrag({ dx: 0, dy: 0, active: false });
  };

  if (!top) return null;
  const pos = fly ?? drag;
  return (
    <div className="flex flex-col gap-3">
      <div className="relative h-[380px] w-full select-none" style={{ touchAction: 'none' }}>
        {cards[1] && (
          <div className="absolute inset-0 scale-[0.94] opacity-60 blur-[1px]">
            <MarketCard m={cards[1]} />
          </div>
        )}
        <div
          role="group"
          aria-label={`${marketCopy(top).title}. Swipe right to back, left to fade, up to skip.`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="absolute inset-0 cursor-grab active:cursor-grabbing"
          style={{
            transform: `translate(${pos.dx}px, ${Math.min(pos.dy, 40)}px) rotate(${pos.dx / 18}deg)`,
            transition: drag.active && !fly ? 'none' : 'transform 0.22s ease-out',
          }}
        >
          <MarketCard m={top} dx={pos.dx} dy={pos.dy} />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <button
          disabled={disabled}
          onClick={() => commit('fade')}
          className="font-display h-14 rounded-2xl border border-down/50 bg-down/15 text-xl font-extrabold text-down active:scale-95 disabled:opacity-40"
        >
          ✕ Fade
        </button>
        <button
          disabled={disabled}
          onClick={() => commit('skip')}
          className="font-display h-14 rounded-2xl border border-white/15 bg-white/5 text-xl font-extrabold active:scale-95 disabled:opacity-40"
        >
          ↑ Skip
        </button>
        <button
          disabled={disabled}
          onClick={() => commit('back')}
          className="font-display h-14 rounded-2xl border border-lime/60 bg-lime/15 text-xl font-extrabold text-lime active:scale-95 disabled:opacity-40"
        >
          ✓ Back
        </button>
      </div>
    </div>
  );
}
