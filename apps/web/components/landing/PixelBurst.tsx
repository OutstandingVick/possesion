'use client';
/** One-shot burst of lime and purple pixels from a point (fired via window event). */
import { useEffect, useState } from 'react';

type Bit = { id: number; x: number; y: number; dx: number; dy: number; c: string };
const COLORS = ['#c6ff3d', '#8b3dff', '#b98cff', '#ffffff'];

export function burst(x: number, y: number) {
  window.dispatchEvent(new CustomEvent('pixel-burst', { detail: { x, y } }));
}

export function PixelBurst() {
  const [bits, setBits] = useState<Bit[]>([]);
  useEffect(() => {
    let id = 0;
    const on = (e: Event) => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const { x, y } = (e as CustomEvent<{ x: number; y: number }>).detail;
      const fresh = Array.from({ length: 22 }, (_, i) => {
        const a = (i / 22) * Math.PI * 2;
        const v = 60 + Math.random() * 90;
        return { id: ++id, x, y, dx: Math.cos(a) * v, dy: Math.sin(a) * v - 40, c: COLORS[i % 4]! };
      });
      setBits((b) => [...b, ...fresh]);
      setTimeout(() => setBits((b) => b.filter((x) => !fresh.includes(x))), 700);
    };
    window.addEventListener('pixel-burst', on);
    return () => window.removeEventListener('pixel-burst', on);
  }, []);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50">
      {bits.map((b) => (
        <span
          key={b.id}
          className="pixel-bit absolute h-2 w-2"
          style={{
            left: b.x,
            top: b.y,
            background: b.c,
            ['--dx' as string]: `${b.dx}px`,
            ['--dy' as string]: `${b.dy}px`,
          }}
        />
      ))}
    </div>
  );
}
