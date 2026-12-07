'use client';
/**
 * Opening shot: you start inside the CRT tunnel. Scrolling pulls the camera back through the
 * screen until the whole cabinet stands in a dark room lit by purple and blue glow.
 */
import { useEffect, useRef, useState } from 'react';
import { seg, useReducedMotion, useScrollProgress } from '../landing/hooks';
import { Cabinet } from './Cabinet';
import { Tunnel } from './Tunnel';

// Screen box inside the cabinet, as fractions of the cabinet (see .cab-bezel in quest.css).
const SCREEN_W = 0.88 * 0.9;
const SCREEN_H = 0.4 * 0.9;
const SCREEN_CY = 0.13 + 0.2;
const RATIO = 640 / 300;

const ease = (t: number) => 1 - Math.pow(1 - t, 3);

export function IntroScene() {
  const ref = useRef<HTMLElement>(null);
  const p = useScrollProgress(ref);
  const reduced = useReducedMotion();
  const [vp, setVp] = useState({ w: 390, h: 844 });
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    on();
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);

  const cabW = Math.min(vp.w * 0.62, (vp.h * 0.78) / RATIO, 360);
  const cabH = cabW * RATIO;
  // Scale at which the screen alone fills the viewport.
  const s0 = Math.max(vp.w / (cabW * SCREEN_W), vp.h / (cabH * SCREEN_H)) * 1.08;
  const t = reduced ? 1 : ease(seg(p, 0.05, 0.75));
  const scale = s0 + (1 - s0) * t;
  const shiftY = (0.5 - SCREEN_CY) * cabH * scale * (1 - t);
  const yaw = -16 * t;
  const overlay = 1 - seg(p, 0, 0.12);

  return (
    <section ref={ref} aria-label="Intro" className="relative h-[320vh]">
      <div className="sticky top-0 h-dvh overflow-hidden">
        {/* room glow, revealed as we pull back */}
        <div aria-hidden className="absolute inset-0" style={{ opacity: t }}>
          <div className="glow-blob glow-purple blob-drift left-1/2 top-1/2 h-[70vmin] w-[70vmin] -translate-x-[80%] -translate-y-[60%]" />
          <div className="glow-blob glow-magenta blob-drift left-1/2 top-1/2 h-[60vmin] w-[60vmin] -translate-x-[10%] -translate-y-[30%] [animation-delay:-4s]" />
          <div className="glow-blob glow-blue left-1/2 top-1/2 h-[50vmin] w-[50vmin] -translate-x-[40%] translate-y-[10%]" />
        </div>
        <div
          className="absolute left-1/2 top-1/2 will-change-transform"
          style={{
            transform: `translate(-50%, -50%) translateY(${shiftY}px) scale(${scale})`,
          }}
        >
          <Cabinet
            width={cabW}
            yaw={yaw}
            pitch={4 * t}
            screen={<Tunnel />}
            onStart={() =>
              document.getElementById('hero')?.scrollIntoView({ behavior: 'smooth' })
            }
          />
        </div>
        {/* full-bleed tunnel on first paint so the edges never show */}
        {overlay > 0 && (
          <div aria-hidden className="absolute inset-0" style={{ opacity: overlay }}>
            <Tunnel />
          </div>
        )}
        <p
          className="brand-text absolute inset-x-0 bottom-[max(env(safe-area-inset-bottom),28px)] text-center text-sm font-bold text-white/80"
          style={{ opacity: 1 - seg(p, 0.1, 0.3) }}
        >
          <span className="blink">Scroll to continue</span>
        </p>
      </div>
    </section>
  );
}
