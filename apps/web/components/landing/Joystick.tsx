'use client';
/** Draggable arcade stick: tilts toward the pointer, springs back on release. */
import { useRef, useState } from 'react';

export function Joystick({ onMove }: { onMove?: (dx: number, dy: number) => void }) {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const origin = useRef<{ x: number; y: number } | null>(null);
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));

  const move = (e: React.PointerEvent) => {
    if (!origin.current) return;
    const x = clamp((e.clientX - origin.current.x) / 40);
    const y = clamp((e.clientY - origin.current.y) / 40);
    setTilt({ x, y });
    onMove?.(x, y);
  };
  const release = () => {
    origin.current = null;
    setTilt({ x: 0, y: 0 });
    onMove?.(0, 0);
  };

  return (
    <div
      role="slider"
      aria-label="Arcade joystick: drag to move the ball"
      aria-valuenow={Math.round(tilt.x * 100)}
      tabIndex={0}
      onKeyDown={(e) => {
        const map: Record<string, [number, number]> = {
          ArrowLeft: [-1, 0],
          ArrowRight: [1, 0],
          ArrowUp: [0, -1],
          ArrowDown: [0, 1],
        };
        const d = map[e.key];
        if (!d) return;
        e.preventDefault();
        setTilt({ x: d[0], y: d[1] });
        onMove?.(d[0], d[1]);
        setTimeout(release, 180);
      }}
      onPointerDown={(e) => {
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        origin.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      className="relative grid h-20 w-20 cursor-grab touch-none place-items-center rounded-full bg-black/60 ring-2 ring-white/10 active:cursor-grabbing"
    >
      <div
        className="absolute bottom-1/2 left-1/2 h-9 w-2.5 origin-bottom -translate-x-1/2 rounded-full bg-gradient-to-b from-zinc-300 to-zinc-600 transition-transform duration-150"
        style={{
          transform: `translateX(-50%) rotate(${tilt.x * 28}deg) scaleY(${1 - Math.abs(tilt.y) * 0.25})`,
        }}
      />
      <div
        className="absolute h-9 w-9 rounded-full bg-[radial-gradient(circle_at_35%_30%,#fff,#b98cff_35%,#4b1a9e)] shadow-[0_6px_14px_rgb(0_0_0/0.6)] transition-transform duration-150"
        style={{ transform: `translate(${tilt.x * 16}px, ${tilt.y * 12 - 26}px)` }}
      />
      <div className="h-6 w-6 rounded-full bg-black ring-2 ring-white/15" />
    </div>
  );
}
