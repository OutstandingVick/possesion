import { IconBrandGithub, IconCube, IconTrophy } from '@tabler/icons-react';
import Link from 'next/link';
import { Mark } from '../Mark';

/** Docs site (apps/docs). Override per deploy with NEXT_PUBLIC_DOCS_URL. */
const DOCS_URL = process.env.NEXT_PUBLIC_DOCS_URL ?? 'http://localhost:3100';

const COLS: { title: string; links: { label: string; href: string; ext?: boolean }[] }[] = [
  {
    title: 'Play',
    links: [
      { label: 'Kick off', href: '/pitch' },
      { label: 'Build a slip', href: '/build' },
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
      { label: 'Docs', href: DOCS_URL, ext: true },
      { label: 'GitHub', href: 'https://github.com/OutstandingVick/possesion', ext: true },
      {
        label: 'Report an issue',
        href: 'https://github.com/OutstandingVick/possesion/issues',
        ext: true,
      },
    ],
  },
];

export function Footer() {
  return (
    <footer className="foot-sky relative overflow-hidden">
      <div aria-hidden className="foot-pitch" />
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
                      <a
                        href={l.href}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[15px] text-white/85 hover:text-brand-lime"
                      >
                        {l.label}
                      </a>
                    ) : (
                      <Link
                        href={l.href}
                        className="text-[15px] text-white/85 hover:text-brand-lime"
                      >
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
      <div className="bg-[#0b0620] px-4 pb-[max(env(safe-area-inset-bottom),20px)]">
        <div className="foot-bar mx-auto flex max-w-6xl items-center justify-between gap-4 px-3 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/25 text-brand-lime">
              <Mark size={24} />
            </span>
            <div className="min-w-0">
              <p className="brand-logo truncate text-sm text-white">Possession</p>
              <p className="truncate font-mono text-[11px] text-white/55">
                Solana devnet demo · play money only
              </p>
            </div>
          </div>
          <nav className="flex shrink-0 gap-1">
            {[
              { label: 'Leaderboard', href: '/leaderboard', I: IconTrophy },
              {
                label: 'GitHub',
                href: 'https://github.com/OutstandingVick/possesion',
                I: IconBrandGithub,
              },
              {
                label: 'Program on devnet',
                href: 'https://explorer.solana.com/address/6Ji6N6pzAPfRTRKTFhzFLZpjkz2f7JHwtDnJPTEz95zS?cluster=devnet',
                I: IconCube,
              },
            ].map(({ label, href, I }) => (
              <a
                key={label}
                href={href}
                aria-label={label}
                {...(href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}
                className="grid h-11 w-11 place-items-center rounded-xl bg-white/10 text-brand-lime transition hover:bg-brand-lime hover:text-black"
              >
                <I size={22} />
              </a>
            ))}
          </nav>
        </div>
        <p className="mt-3 text-center font-mono text-[11px] text-white/40">© 2026 Possession</p>
      </div>
    </footer>
  );
}
