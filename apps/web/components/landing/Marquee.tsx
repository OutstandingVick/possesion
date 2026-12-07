/** Scrolling arcade ticker between sections. */
const ITEMS = [
  'Own the match',
  '★',
  'Back · Fade · Cash out',
  '★',
  'Live on Solana',
  '★',
  'No signup demo',
  '★',
];

export function Marquee() {
  const row = [...ITEMS, ...ITEMS];
  return (
    <div
      aria-hidden
      className="overflow-hidden border-y-2 border-brand-purple bg-brand-purple py-2.5"
    >
      <div className="marquee-track">
        {row.map((t, i) => (
          <span
            key={i}
            className={`brand-display whitespace-nowrap px-4 text-sm ${t === '★' ? 'text-brand-lime' : 'text-white'}`}
          >
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}
