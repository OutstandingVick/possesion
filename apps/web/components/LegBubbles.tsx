'use client';
/** Each leg as a glowing bubble sized by stake. Lime = backing, purple = fading. */
export interface Bubble {
  key: string | number;
  label: string;
  stake: number;
  side: 'yes' | 'no';
  status?: 'open' | 'won' | 'lost' | 'sold';
  value?: number;
  onClick?: () => void;
}

const COLOR = { yes: '#c9d900', no: '#6331d8', won: '#3dffa0', lost: '#5a1424', sold: '#4a4658' };

export function LegBubbles({
  bubbles,
  height = 240,
  placeholder,
}: {
  bubbles: Bubble[];
  height?: number;
  placeholder?: string;
}) {
  const max = Math.max(1, ...bubbles.map((b) => b.stake));
  return (
    <div
      className="glass cut-lg edge-purple relative flex flex-wrap content-center items-center justify-center gap-3 p-5"
      style={{ minHeight: height }}
    >
      {!bubbles.length && placeholder && <p className="mono-label text-center">{placeholder}</p>}
      {bubbles.map((b, i) => {
        const d = 64 + 54 * Math.sqrt(b.stake / max);
        const open = !b.status || b.status === 'open';
        const tone = open ? COLOR[b.side] : COLOR[b.status as 'won' | 'lost' | 'sold'];
        const dark = open && b.side === 'yes';
        return (
          <button
            key={b.key}
            type="button"
            onClick={b.onClick}
            disabled={!b.onClick}
            className="bubble bob"
            style={
              { width: d, height: d, '--b': tone, animationDelay: `${i * -0.7}s` } as React.CSSProperties
            }
            aria-label={`${b.label}, ${b.side === 'yes' ? 'back' : 'fade'}, stake $${b.stake.toFixed(2)}`}
          >
            <span className="px-1">
              <span
                className={`font-display block text-[11px] leading-tight ${dark ? 'text-ink' : 'text-white'}`}
              >
                {b.label}
              </span>
              <span
                className={`block font-mono text-[10px] font-bold ${dark ? 'text-ink/70' : 'text-white/75'}`}
              >
                {b.status === 'won'
                  ? 'WON'
                  : b.status === 'lost'
                    ? 'LOST'
                    : b.status === 'sold'
                      ? 'SOLD'
                      : `$${(b.value ?? b.stake).toFixed(2)}`}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
