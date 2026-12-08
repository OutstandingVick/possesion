'use client';
/** Cabinet close-up: a "Welcome / Main menu" grid of moments, selectable by arrow keys or tap. */
import { useEffect, useRef, useState } from 'react';
import { useInView } from '../landing/hooks';
import { Glyph } from '../Glyph';
import { Cabinet } from './Cabinet';
import { FEATURES } from './moments';

const COLS = 3;

export function MenuScreen({ active, onPick }: { active: number; onPick?: (i: number) => void }) {
  return (
    <div className="scanlines @container absolute inset-0 flex flex-col bg-[#0d0820] p-[6%]">
      <div className="flex items-baseline justify-between gap-[3cqi]">
        <span className="brand-text text-[4.5cqi] font-bold text-white/60">Welcome, player</span>{' '}
        <span className="brand-text text-[4.5cqi] font-bold text-brand-lime">CREDIT 01</span>
      </div>
      <p className="brand-display mt-[3%] text-[8cqi] text-white">Main menu</p>
      <div className="mt-[5%] grid flex-1 grid-cols-3 gap-[3%]">
        {FEATURES.map((f, i) => (
          <button
            key={f.key}
            type="button"
            tabIndex={onPick ? 0 : -1}
            onClick={() => onPick?.(i)}
            className={`flex flex-col items-center justify-center gap-[6%] rounded-[2cqi] border transition ${
              i === active
                ? 'border-brand-lime bg-brand-purple shadow-[0_0_4cqi_rgb(242_255_73/0.5)]'
                : 'border-white/10 bg-white/5'
            }`}
          >
            <Glyph e={f.icon} size="9cqi" stroke={1.8} className={i === active ? 'text-brand-lime' : 'text-white'} />
            <span className="brand-display text-[3.6cqi] text-white">{f.tab}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function MenuScene() {
  const ref = useRef<HTMLElement>(null);
  const seen = useInView(ref, 0.4);
  const [active, setActive] = useState(0);

  // Attract mode: the cursor wanders until someone takes over.
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (!seen || touched) return;
    const id = setInterval(() => setActive((a) => (a + 1) % FEATURES.length), 1400);
    return () => clearInterval(id);
  }, [seen, touched]);

  const onKey = (e: React.KeyboardEvent) => {
    const n = FEATURES.length;
    const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: COLS, ArrowUp: -COLS }[e.key];
    if (d === undefined) return;
    e.preventDefault();
    setTouched(true);
    setActive((a) => (a + d + n) % n);
  };

  return (
    <section
      ref={ref}
      aria-label="Main menu"
      onKeyDown={onKey}
      className="relative grid place-items-center overflow-hidden px-4 py-24"
    >
      <div aria-hidden className="glow-blob glow-purple blob-drift h-[70vmin] w-[90vmin]" />
      <div aria-hidden className="glow-blob glow-blue left-[60%] top-[20%] h-[40vmin] w-[40vmin]" />
      {/* close-up: only the top of the cabinet, fading into the dark */}
      <div className="h-[clamp(440px,62vw,740px)] overflow-hidden [mask-image:linear-gradient(black_72%,transparent)]">
      <Cabinet
        width="clamp(280px, 40vw, 480px)"
        yaw={0}
        pitch={0}
        screen={
          <MenuScreen
            active={active}
            onPick={(i) => {
              setTouched(true);
              setActive(i);
              document.getElementById(`feature-${FEATURES[i]!.key}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }}
          />
        }
      />
      </div>
      <p className="brand-text relative mt-8 text-center text-sm text-white/55">
        Use the arrow keys or tap a tile.
      </p>
    </section>
  );
}
