import Link from 'next/link';

const COLS: { title: string; links: { label: string; href: string; ext?: boolean }[] }[] = [
  {
    title: 'Play',
    links: [
      { label: 'Try the demo', href: '/lobby' },
      { label: 'Build a squad', href: '/build' },
      { label: 'Leaderboard', href: '/leaderboard' },
    ],
  },
  {
    title: 'How it works',
    links: [
      { label: 'Watch it move', href: '#feature-live' },
      { label: 'Join a match', href: '#join' },
      { label: 'Options', href: '#options' },
    ],
  },
  {
    title: 'On-chain',
    links: [
      {
        label: 'Program on devnet',
        href: 'https://explorer.solana.com/address/6Ji6N6pzAPfRTRKTFhzFLZpjkz2f7JHwtDnJPTEz95zS?cluster=devnet',
        ext: true,
      },
    ],
  },
  {
    title: 'Project',
    links: [
      { label: 'GitHub', href: 'https://github.com/OutstandingVick/possesion', ext: true },
      { label: 'Report an issue', href: 'https://github.com/OutstandingVick/possesion/issues', ext: true },
    ],
  },
];

export function Footer() {
  return (
    <footer className="foot-sky relative overflow-hidden">
      <div aria-hidden className="foot-stars" />
      <div className="relative mx-auto w-full max-w-6xl px-6 pt-20">
      <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4">
        {COLS.map((c) => (
          <div key={c.title}>
            <p className="foot-rule mono-label pt-4 !text-white/80">{c.title}</p>
            <ul className="mt-6 space-y-4">
              {c.links.map((l) => (
                <li key={l.label}>
                  {l.ext ? (
                    <a href={l.href} target="_blank" rel="noreferrer" className="text-[15px] text-white/85 hover:text-brand-lime">
                      {l.label}
                    </a>
                  ) : (
                    <Link href={l.href} className="text-[15px] text-white/85 hover:text-brand-lime">
                      {l.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p aria-hidden className="foot-word brand-display mt-16 select-none leading-[0.8]">
        POSSESSION
      </p>
      </div>
      <div aria-hidden className="foot-sea" />
    </footer>
  );
}
