'use client';
/**
 * Scroll-driven intro: you start inside the arcade screen; scrolling pulls the camera back to reveal
 * the whole Possession cabinet, then the tagline. The joystick moves the ball on screen.
 */
import { useEffect, useRef, useState } from 'react';
import { ArcadeButton } from './ArcadeButton';
import { CrtScreen } from './CrtScreen';
import { Joystick } from './Joystick';
import { Pixel } from './Pixel';
import { BALL } from './sprites';
import { seg, useReducedMotion, useScrollProgress } from './hooks';

export function ArcadeIntro() {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const p = useScrollProgress(ref);
  const zoom = reduced ? 1 : 1 + (1 - seg(p, 0, 0.55)) * 0.85;
  const tagline = reduced ? 1 : seg(p, 0.55, 0.85);
  const [ball, setBall] = useState({ x: 0, y: 0 });

  const nudge = (dx: number, dy: number) =>
    setBall((b) => ({
      x: Math.max(-110, Math.min(110, b.x + dx * 18)),
      y: Math.max(-50, Math.min(50, b.y + dy * 14)),
    }));
  const start = () =>
    document.getElementById('press-start')?.scrollIntoView({ behavior: 'smooth' });

  // Keyboard players: arrows move the ball, Enter jumps to PRESS START (while the intro is on screen).
  const live = useRef({ p, nudge, start });
  live.current = { p, nudge, start };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (
        live.current.p >= 1 ||
        t?.closest('input,textarea,button,a,[role="slider"],[role="button"]')
      )
        return;
      if (e.key === 'Enter') live.current.start();
      if (e.key === 'ArrowLeft') live.current.nudge(-1, 0);
      if (e.key === 'ArrowRight') live.current.nudge(1, 0);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <section ref={ref} aria-label="Possession arcade" className={reduced ? '' : 'h-[260vh]'}>
      <div className="sticky top-0 flex h-dvh flex-col items-center justify-center overflow-hidden">
        <div
          className="relative w-[min(92vw,420px)] will-change-transform lg:w-[520px]"
          style={{ transform: `scale(${zoom})`, transformOrigin: '50% 34%' }}
        >
          {/* marquee */}
          <div className="mx-3 rounded-t-[22px] bg-gradient-to-b from-brand-purple to-brand-purple-deep px-4 py-2 text-center shadow-[0_0_40px_rgb(139_61_255/0.6)]">
            <span className="brand-display text-sm tracking-[0.25em] text-white">
              Possession arcade
            </span>
          </div>
          {/* cabinet body */}
          <div className="rounded-[26px] border-2 border-brand-purple/50 bg-gradient-to-b from-[#1a0f30] to-[#0d0818] p-3 shadow-[0_30px_80px_rgb(0_0_0/0.8)]">
            <div className="relative aspect-[4/3] rounded-[20px] bg-black p-2">
              <CrtScreen progress={p} />
              <div
                aria-hidden
                className="pointer-events-none absolute left-1/2 top-[78%] transition-transform duration-150"
                style={{
                  transform: `translate(calc(-50% + ${ball.x}px), calc(-50% + ${ball.y}px))`,
                }}
              >
                <Pixel sprite={BALL} size={26} />
              </div>
            </div>
            {/* control panel */}
            <div className="mt-3 flex items-center justify-between rounded-[18px] bg-gradient-to-b from-[#24163f] to-[#120a22] px-5 py-4">
              <Joystick onMove={nudge} />
              <div className="flex items-end gap-2">
                <ArcadeButton
                  color="purple"
                  label="Kick left"
                  size={34}
                  onPress={() => nudge(-2, -1)}
                />
                <ArcadeButton
                  color="purple"
                  label="Kick right"
                  size={34}
                  onPress={() => nudge(2, -1)}
                />
                <ArcadeButton
                  color="lime"
                  label="Start: jump to the demo"
                  size={48}
                  onPress={start}
                />
              </div>
            </div>
          </div>
        </div>

        <div
          className="mt-8 px-6 text-center"
          style={{ opacity: tagline, transform: `translateY(${(1 - tagline) * 24}px)` }}
        >
          <p className="brand-display chrome-text text-[clamp(28px,8vw,56px)]">
            Don&apos;t bet on the match.
          </p>
          <p className="brand-display lime-text mt-1 text-[clamp(32px,9vw,64px)]">Own it.</p>
        </div>
      </div>
    </section>
  );
}
