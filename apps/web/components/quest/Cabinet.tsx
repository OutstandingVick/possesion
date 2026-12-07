'use client';
/**
 * A dimensional handheld console built from CSS 3D faces: rounded shell with neon side trims,
 * a screen bezel with power LED, d-pad, A/B buttons, select/start pills and a speaker grille.
 * `screen` is rendered inside the CRT; `yaw`/`pitch` angle the whole machine.
 */
import type { CSSProperties, ReactNode } from 'react';

export function Cabinet({
  screen,
  width = 300,
  yaw = -18,
  pitch = 4,
  marquee = 'POSSESSION',
  onStart,
  className = '',
  style,
}: {
  screen: ReactNode;
  width?: number | string;
  yaw?: number;
  pitch?: number;
  marquee?: string;
  onStart?: () => void;
  className?: string;
  style?: CSSProperties;
}) {
  const w = typeof width === 'number' ? `${width}px` : width;
  return (
    <div className={`cab-scene ${className}`} style={style}>
      <div
        className="cab"
        style={{ '--w': w, transform: `rotateX(${pitch}deg) rotateY(${yaw}deg)` } as CSSProperties}
      >
        <div className="cab-floor" aria-hidden />
        <div className="cab-face cab-back" aria-hidden />
        <div className="cab-face cab-top" aria-hidden />
        <div className="cab-face cab-side cab-side-l" aria-hidden />
        <div className="cab-face cab-side cab-side-r" aria-hidden />
        <div className="cab-face cab-front" aria-hidden />
        <div className="cab-front-wrap">
          <div className="cab-marquee">
            <span className="brand-logo text-brand-lime" style={{ fontSize: `calc(${w} * 0.06)` }}>
              {marquee}
            </span>
          </div>
          <div className="cab-bezel">
            <div className="cab-screen">
              {screen}
              <div className="cab-glare" aria-hidden />
            </div>
          </div>
          <div className="cab-deck">
            <span className="cab-dpad" aria-hidden />
            <div className="cab-ab" aria-hidden>
              <span className="cab-btn" style={{ '--c': '#e8364f' } as CSSProperties} />
              <span className="cab-btn" style={{ '--c': '#f2ff49' } as CSSProperties} />
            </div>
            <div className="cab-pills">
              <span className="cab-pill" aria-hidden />
              {onStart ? (
                <button type="button" className="cab-big" aria-label="Start" onClick={onStart} />
              ) : (
                <span className="cab-big" aria-hidden />
              )}
            </div>
          </div>
          <div className="cab-coin" aria-hidden>
            <span />
            <span />
          </div>
        </div>
      </div>
    </div>
  );
}
