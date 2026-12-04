'use client';
/** The squad as players on a pitch: one jersey per leg. */
import { useEffect, useState } from 'react';

export interface JerseyProps {
  label: string;
  side: 'yes' | 'no';
  value?: number;
  delta?: { d: number; at: number };
  status?: 'open' | 'won' | 'lost' | 'sold';
  number: number;
  onClick?: () => void;
  dropIn?: boolean;
  sub?: string;
}

export function Jersey({
  label,
  side,
  value,
  delta,
  status = 'open',
  number,
  onClick,
  dropIn,
  sub,
}: JerseyProps) {
  const [pulse, setPulse] = useState(0);
  useEffect(() => {
    if (delta) setPulse(delta.at);
  }, [delta]);
  const color = side === 'yes' ? 'fill-lime' : 'fill-white';
  const fresh = delta && Date.now() - delta.at < 4000;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex w-[76px] flex-col items-center ${dropIn ? 'drop-in' : ''} ${status === 'sold' ? 'opacity-50' : ''}`}
      aria-label={`${label} ${side === 'yes' ? 'back' : 'fade'}${value !== undefined ? ` worth $${value.toFixed(2)}` : ''}`}
    >
      <svg viewBox="0 0 64 60" className="h-14 w-14 drop-shadow-[0_6px_10px_rgba(0,0,0,0.5)]">
        <path
          className={color}
          d="M20 4 L8 10 L1 24 L11 29 L14 24 L14 58 L50 58 L50 24 L53 29 L63 24 L56 10 L44 4 C42 10 37 13 32 13 C27 13 22 10 20 4 Z"
        />
        <path
          d="M20 4 C22 10 27 13 32 13 C37 13 42 10 44 4"
          className="fill-none stroke-ink/40"
          strokeWidth="2"
        />
        <text
          x="32"
          y="44"
          textAnchor="middle"
          className="fill-ink font-display"
          fontSize="22"
          fontWeight="800"
        >
          {number}
        </text>
      </svg>
      <span className="mt-0.5 max-w-full truncate rounded bg-ink/80 px-1.5 text-[10px] font-bold uppercase tracking-wide">
        {label}
      </span>
      {value !== undefined && (
        <span className="text-[11px] font-semibold tabular-nums text-white/90">
          ${value.toFixed(2)}
        </span>
      )}
      {sub && <span className="text-[10px] text-white/60">{sub}</span>}
      {fresh && delta && status === 'open' && (
        <span
          key={pulse}
          className={`pulse-badge absolute -right-1 -top-1 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums text-ink ${delta.d >= 0 ? 'bg-up' : 'bg-down'}`}
        >
          {delta.d >= 0 ? '▲' : '▼'}
          {Math.abs(delta.d).toFixed(2)}
        </span>
      )}
      {status === 'won' && <Stamp text="WON" ok />}
      {status === 'lost' && <Stamp text="LOST" />}
      {status === 'sold' && <Stamp text="SOLD" sold />}
    </button>
  );
}

function Stamp({ text, ok, sold }: { text: string; ok?: boolean; sold?: boolean }) {
  return (
    <span
      className={`stamp absolute left-1/2 top-3 -translate-x-1/2 rounded-md border-2 px-1.5 text-xs font-black ${
        ok
          ? 'border-up bg-ink/70 text-up'
          : sold
            ? 'border-white bg-ink/70 text-white'
            : 'border-down bg-ink/70 text-down'
      }`}
    >
      {ok ? '✅ ' : sold ? '' : '❌ '}
      {text}
    </span>
  );
}

/** Formation slots for 1-5 players (percent positions). */
const SLOTS: Record<number, [number, number][]> = {
  0: [],
  1: [[50, 50]],
  2: [
    [30, 50],
    [70, 50],
  ],
  3: [
    [50, 28],
    [25, 68],
    [75, 68],
  ],
  4: [
    [30, 28],
    [70, 28],
    [30, 70],
    [70, 70],
  ],
  5: [
    [50, 20],
    [22, 48],
    [78, 48],
    [33, 78],
    [67, 78],
  ],
};

export function Pitch({
  players,
  height = 300,
  placeholder,
}: {
  players: JerseyProps[];
  height?: number;
  placeholder?: string;
}) {
  const slots = SLOTS[Math.min(players.length, 5)]!;
  return (
    <div
      className="pitch-bg relative w-full overflow-hidden rounded-3xl border border-white/10"
      style={{ height }}
    >
      {/* markings */}
      <div className="pointer-events-none absolute inset-3 rounded-2xl border-2 border-white/15" />
      <div className="pointer-events-none absolute left-3 right-3 top-1/2 border-t-2 border-white/15" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/15" />
      <div className="pointer-events-none absolute left-1/2 top-3 h-10 w-32 -translate-x-1/2 border-2 border-t-0 border-white/15" />
      <div className="pointer-events-none absolute bottom-3 left-1/2 h-10 w-32 -translate-x-1/2 border-2 border-b-0 border-white/15" />
      {players.length === 0 && placeholder && (
        <p className="absolute inset-0 grid place-items-center px-8 text-center text-sm text-white/50">
          {placeholder}
        </p>
      )}
      {players.map((p, i) => {
        const [x, y] = slots[i]!;
        return (
          <div
            key={`${p.label}-${i}`}
            className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-500"
            style={{ left: `${x}%`, top: `${y}%` }}
          >
            <Jersey {...p} />
          </div>
        );
      })}
    </div>
  );
}
