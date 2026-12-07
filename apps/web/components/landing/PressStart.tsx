'use client';
/** Final call to action: the mascot, a speech bubble and the real demo / wallet buttons. */
import { LandingCtas } from '@/components/Landing';
import { Pixel } from './Pixel';
import { MASCOT, TROPHY } from './sprites';

export function PressStart() {
  return (
    <section
      id="press-start"
      aria-label="Start playing"
      className="mx-auto w-full max-w-[440px] px-5 pb-16 pt-14"
    >
      <div className="glass-clip p-5" style={{ ['--edge' as string]: 'var(--color-brand-lime)' }}>
        <div className="flex items-end gap-3">
          <Pixel sprite={MASCOT} size={64} className="float-y" title="Possession mascot" />
          <div className="relative mb-6 rounded-xl bg-white px-3 py-2 text-black">
            <p className="brand-text text-sm font-bold">
              Ready, player one? Your demo wallet is on me.
            </p>
            <span className="absolute -left-1.5 bottom-2 h-3 w-3 rotate-45 bg-white" />
          </div>
        </div>
        <h2 className="brand-display mt-4 text-[38px]">
          <span className="chrome-text">Press</span> <span className="lime-text">start</span>
        </h2>
        <p className="brand-text mt-2 text-sm text-white/70">
          A full match takes about four minutes. Climb the leaderboard and grab the trophy.
        </p>
        <div className="my-4 flex justify-center">
          <Pixel sprite={TROPHY} size={56} />
        </div>
        <LandingCtas brand />
      </div>
    </section>
  );
}
