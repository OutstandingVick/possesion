'use client';
/** Number that counts up once it scrolls into view. */
import { useEffect, useRef, useState } from 'react';
import { useInView, useReducedMotion } from './hooks';

export function CountUp({
  to,
  decimals = 0,
  prefix = '',
  suffix = '',
  ms = 1200,
}: {
  to: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  ms?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, 0.5);
  const reduced = useReducedMotion();
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!seen) return;
    if (reduced) return setV(to);
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      setV(to * (1 - (1 - k) ** 3));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [seen, reduced, to, ms]);
  return (
    <span ref={ref} className="tabular-nums">
      {prefix}
      {v.toFixed(decimals)}
      {suffix}
    </span>
  );
}
