'use client';
/** Picks as glowing bubbles sized by stake (Back = lime, Fade = purple). Tap one to pop it. */
export type ToyPick = { id: string; label: string; side: 'back' | 'fade' };

export function SquadBubbles({ picks, onPop }: { picks: ToyPick[]; onPop: (id: string) => void }) {
  if (!picks.length)
    return (
      <p className="brand-text py-8 text-center text-sm text-white/45">
        Your squad shows up here. Swipe a card.
      </p>
    );
  const share = Math.round(100 / picks.length);
  return (
    <div className="relative flex min-h-[170px] flex-wrap items-center justify-center gap-2 py-3">
      {picks.map((p, i) => {
        const size = 70 + (picks.length <= 2 ? 40 : 18) - i * 4;
        const lime = p.side === 'back';
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => onPop(p.id)}
            aria-label={`Remove ${p.label}`}
            className="grid place-items-center rounded-full text-center transition-transform active:scale-90"
            style={{
              width: size,
              height: size,
              background: lime
                ? 'radial-gradient(circle at 35% 30%, #f1ffc9, #c6ff3d 45%, #5d8a00)'
                : 'radial-gradient(circle at 35% 30%, #efe2ff, #8b3dff 50%, #2c0c66)',
              boxShadow: lime
                ? '0 0 30px rgb(198 255 61 / 0.45)'
                : '0 0 30px rgb(139 61 255 / 0.55)',
              color: lime ? '#0a0a0c' : '#fff',
            }}
          >
            <span>
              <span className="brand-display block text-lg leading-none">{share}%</span>
              <span className="brand-text block px-1 text-[9px] font-bold uppercase leading-tight">
                {p.label}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
