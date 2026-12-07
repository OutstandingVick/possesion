'use client';
import { burst } from './PixelBurst';
/** Chunky round arcade button that visibly sinks when pressed. */
export function ArcadeButton({
  color,
  label,
  size = 44,
  onPress,
}: {
  color: 'lime' | 'purple' | 'white';
  label: string;
  size?: number;
  onPress?: () => void;
}) {
  const tone = {
    lime: 'from-[#eaffb0] via-brand-lime to-[#6f9a12] shadow-[0_0_24px_rgb(198_255_61/0.55)]',
    purple:
      'from-[#e3d0ff] via-brand-purple to-brand-purple-deep shadow-[0_0_20px_rgb(139_61_255/0.55)]',
    white: 'from-white via-zinc-200 to-zinc-500',
  }[color];
  return (
    <button
      type="button"
      aria-label={label}
      onClick={(e) => {
        navigator.vibrate?.(10);
        const r = e.currentTarget.getBoundingClientRect();
        burst(r.left + r.width / 2, r.top + r.height / 2);
        onPress?.();
      }}
      className="group relative rounded-full bg-black/70 p-1.5 ring-2 ring-white/10"
      style={{ width: size + 12, height: size + 12 }}
    >
      <span
        className={`block h-full w-full rounded-full bg-gradient-to-b ${tone} translate-y-[-3px] transition-transform duration-75 group-active:translate-y-0`}
      />
    </button>
  );
}
