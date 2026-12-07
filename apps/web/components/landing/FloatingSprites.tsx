'use client';
/** Pixel props drifting behind the page; they lean toward the pointer (or phone tilt). */
import { useEffect, useState } from 'react';
import { Pixel, type Sprite } from './Pixel';
import { BALL, COIN, STAR, TROPHY, WHISTLE } from './sprites';
import { useReducedMotion } from './hooks';

const PROPS: { sprite: Sprite; top: string; left: string; size: number; depth: number }[] = [
  { sprite: COIN, top: '18%', left: '6%', size: 34, depth: 18 },
  { sprite: STAR, top: '34%', left: '86%', size: 26, depth: 28 },
  { sprite: BALL, top: '58%', left: '4%', size: 30, depth: 22 },
  { sprite: WHISTLE, top: '72%', left: '84%', size: 36, depth: 14 },
  { sprite: TROPHY, top: '88%', left: '10%', size: 34, depth: 20 },
];

export function FloatingSprites() {
  const reduced = useReducedMotion();
  const [lean, setLean] = useState({ x: 0, y: 0 });
  useEffect(() => {
    if (reduced) return;
    const onMove = (e: PointerEvent) =>
      setLean({ x: e.clientX / window.innerWidth - 0.5, y: e.clientY / window.innerHeight - 0.5 });
    const onTilt = (e: DeviceOrientationEvent) =>
      setLean({ x: (e.gamma ?? 0) / 60, y: ((e.beta ?? 45) - 45) / 60 });
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('deviceorientation', onTilt, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('deviceorientation', onTilt);
    };
  }, [reduced]);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden opacity-60">
      {PROPS.map((p, i) => (
        <div
          key={i}
          className="float-y absolute transition-transform duration-300 ease-out"
          style={{
            top: p.top,
            left: p.left,
            animationDelay: `${i * 0.6}s`,
            transform: `translate(${lean.x * p.depth}px, ${lean.y * p.depth}px)`,
          }}
        >
          <Pixel sprite={p.sprite} size={p.size} />
        </div>
      ))}
    </div>
  );
}
