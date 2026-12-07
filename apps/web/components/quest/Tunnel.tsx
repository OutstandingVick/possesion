'use client';
/** Concentric glowing CRT rings with the Possession logo in the middle. Used full-screen and inside cabinet screens. */
import type { ReactNode } from 'react';
import { Pixel } from '../landing/Pixel';
import { BALL } from '../landing/sprites';

const RINGS = 9;

export function Tunnel({
  children,
  showLogo = true,
  className = '',
}: {
  children?: ReactNode;
  showLogo?: boolean;
  className?: string;
}) {
  return (
    <div className={`tunnel scanlines @container ${className}`}>
      {Array.from({ length: RINGS }, (_, i) => {
        const k = 1 - i / RINGS;
        return (
          <div
            key={i}
            aria-hidden
            className="tunnel-ring"
            style={{
              width: `${k * 96}%`,
              height: `${k * 92}%`,
              animationDelay: `${i * -0.24}s`,
              opacity: 0.35 + k * 0.6,
            }}
          />
        );
      })}
      {showLogo && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-[3cqi]">
          <div className="flex items-center gap-[3cqi]">
            <Pixel sprite={BALL} size={18} className="h-[6cqi] w-[6cqi]" />
            <span className="brand-logo lime-text text-[clamp(6px,12cqi,120px)] leading-none">
              Possession
            </span>
            <Pixel sprite={BALL} size={18} className="h-[6cqi] w-[6cqi]" />
          </div>
          {children}
        </div>
      )}
    </div>
  );
}
