'use client';
import { IconArrowRight, IconArrowUpRight } from '@tabler/icons-react';
/** Options: copy on the left, a floating cabinet with chips that restyle its screen live. */
import { useState } from 'react';
import { useTryDemo } from '../Landing';
import { Glyph } from '../Glyph';
import { Cabinet } from './Cabinet';

const STICKERS = ['⚽', '🔥', '🦁', '👑', '🐐'];
const KITS = ['#6331d8', '#f2ff49', '#e8364f', '#3b8bff', '#ffffff'];

export function OptionsSection() {
  const { busy, tryDemo } = useTryDemo();
  const [name, setName] = useState('');
  const [sticker, setSticker] = useState('⚽');
  const [kit, setKit] = useState(KITS[0]!);
  const dark = kit === '#f2ff49' || kit === '#ffffff';

  return (
    <section
      id="options"
      className="relative mx-auto grid max-w-6xl items-center gap-12 overflow-hidden px-6 py-24 md:grid-cols-2 md:py-32"
    >
      <div className="max-w-[30rem]">
        <p className="q-eyebrow">Options</p>
        <h2 className="q-h1 mt-4 text-[clamp(32px,4.6vw,64px)] text-white">Your squad, your style</h2>
        <p className="brand-text mt-6 text-base leading-relaxed text-white/70 md:text-lg">
          Name your squad, pick a mascot and a kit. It follows you onto the live pitch, the
          leaderboard and the share card you post at full time.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-5">
          <button type="button" className="pill pill-line" onClick={tryDemo} disabled={!!busy}>
            {busy === 'demo' ? 'Setting you up…' : 'Build your squad'}
          </button>
          <a href="/leaderboard" className="brand-text text-sm font-bold text-white underline-offset-4 hover:underline">
            See the leaderboard <IconArrowUpRight size={15} className="inline align-[-0.15em]" aria-hidden />
          </a>
        </div>
      </div>

      <div className="relative grid min-h-[560px] place-items-center">
        <div aria-hidden className="glow-blob glow-purple blob-drift h-[70%] w-[80%]" />
        <div aria-hidden className="glow-blob glow-lime left-[55%] top-[55%] h-[30%] w-[30%]" />
        <div className="chip-float">
          <Cabinet
            width="clamp(170px, 20vw, 250px)"
            yaw={-22}
            pitch={8}
            screen={
              <div
                className="scanlines @container absolute inset-0 flex flex-col items-center justify-center gap-[4%] transition-colors"
                style={{ background: kit }}
              >
                <Glyph e={sticker} size="26cqi" stroke={1.6} className={dark ? 'text-black' : 'text-white'} />
                <span className={`brand-display max-w-[90%] truncate text-[9cqi] ${dark ? 'text-black' : 'text-white'}`}>
                  {name.trim() || 'Your squad'}
                </span>
              </div>
            }
          />
        </div>

        {/* floating chips */}
        <label className="chip chip-float absolute left-0 top-[8%] flex items-center gap-3 py-2 pl-4 pr-2 [animation-delay:-1s]">
          <span className="q-eyebrow text-[10px]">Text</span>
          <input
            value={name}
            maxLength={14}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name…"
            className="brand-text w-32 rounded-full bg-white/10 px-3 py-1.5 text-sm text-white outline-none placeholder:text-white/40 focus:ring-1 focus:ring-brand-lime"
          />
        </label>
        <div className="chip chip-float absolute right-0 top-[60%] flex items-center gap-2 py-2 pl-4 pr-3 [animation-delay:-2.5s]">
          <span className="q-eyebrow text-[10px]">Stickers</span>
          {STICKERS.map((s) => (
            <button
              key={s}
              type="button"
              aria-label={`Sticker ${s}`}
              aria-pressed={s === sticker}
              onClick={() => setSticker(s)}
              className={`grid h-8 w-8 place-items-center rounded-full text-base transition ${s === sticker ? 'bg-white/20 ring-1 ring-brand-lime' : 'hover:bg-white/10'}`}
            >
              <Glyph e={s} size={17} />
            </button>
          ))}
        </div>
        <div className="chip chip-float absolute bottom-[10%] left-0 flex items-center gap-2 py-2 pl-4 pr-3 [animation-delay:-4s]">
          <span className="q-eyebrow text-[10px]">Colour</span>
          {KITS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Kit colour ${c}`}
              aria-pressed={c === kit}
              onClick={() => setKit(c)}
              className={`h-7 w-7 rounded-full transition ${c === kit ? 'ring-2 ring-white ring-offset-2 ring-offset-black' : ''}`}
              style={{ background: c }}
            />
          ))}
        </div>
        <a
          href="https://github.com/OutstandingVick/possesion/issues"
          target="_blank"
          rel="noreferrer"
          className="chip brand-text absolute -bottom-2 right-0 px-5 py-3 text-sm font-bold text-white"
        >
          A private league…? Just ask <IconArrowRight size={15} className="inline align-[-0.15em]" aria-hidden />
        </a>
      </div>
    </section>
  );
}
