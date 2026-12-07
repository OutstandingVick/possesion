/**
 * Segmented ring gauge. `value` 0..1 lights that share of the segments; the centre holds children
 * (the big pixel number). Colour flips to red when `down`.
 */
export function RingGauge({
  value,
  size = 220,
  segments = 36,
  down = false,
  children,
}: {
  value: number;
  size?: number;
  segments?: number;
  down?: boolean;
  children?: React.ReactNode;
}) {
  const lit = Math.round(Math.min(1, Math.max(0, value)) * segments);
  const r = 44;
  const on = down ? '#ff5470' : '#f2ff49';
  const pt = (ang: number) => `${50 + r * Math.cos(ang)} ${50 + r * Math.sin(ang)}`;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
        {Array.from({ length: segments }, (_, i) => {
          const a = (i / segments) * Math.PI * 2;
          const a2 = ((i + 0.62) / segments) * Math.PI * 2;
          const active = i < lit;
          return (
            <path
              key={i}
              d={`M ${pt(a)} A ${r} ${r} 0 0 1 ${pt(a2)}`}
              fill="none"
              stroke={active ? on : 'rgb(255 255 255 / 0.1)'}
              strokeWidth={7}
              style={{
                filter: active ? `drop-shadow(0 0 2px ${on})` : undefined,
                transition: 'stroke 0.4s',
                transitionDelay: `${i * 12}ms`,
              }}
            />
          );
        })}
        <circle
          cx="50"
          cy="50"
          r="36"
          fill="none"
          stroke="rgb(166 140 245 / 0.25)"
          strokeWidth="0.6"
          strokeDasharray="1 2"
        />
      </svg>
      <div className="relative flex flex-col items-center text-center">{children}</div>
    </div>
  );
}
