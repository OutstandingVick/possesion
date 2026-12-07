'use client';
/** Segmented "power bar" across the top that fills as you scroll the page. */
import { useEffect, useState } from 'react';

const SEGMENTS = 20;

export function PowerBar() {
  const [p, setP] = useState(0);
  useEffect(() => {
    let raf = 0;
    const on = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const max = document.documentElement.scrollHeight - window.innerHeight;
        setP(max > 0 ? window.scrollY / max : 0);
      });
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => {
      window.removeEventListener('scroll', on);
      cancelAnimationFrame(raf);
    };
  }, []);
  const lit = Math.round(p * SEGMENTS);
  return (
    <div aria-hidden className="fixed inset-x-0 top-0 z-40 flex gap-[2px] px-[2px] pt-[2px]">
      {Array.from({ length: SEGMENTS }, (_, i) => (
        <span
          key={i}
          className="h-1 flex-1 transition-colors duration-150"
          style={{
            background:
              i < lit ? (i > SEGMENTS * 0.8 ? '#f2ff49' : '#6331d8') : 'rgb(255 255 255 / 0.08)',
          }}
        />
      ))}
    </div>
  );
}
