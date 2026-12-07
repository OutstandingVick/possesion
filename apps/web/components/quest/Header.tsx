'use client';
/** Fixed header: logo, a filled CTA pill and a hamburger that opens a full-screen menu. */
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useTryDemo } from '../Landing';
import { Mark } from '../Mark';

const LINKS = [
  { href: '#hero', label: 'Press start' },
  { href: '#join', label: 'Play with friends' },
  { href: '#feature-pick', label: 'How it plays' },
  { href: '#options', label: 'Your squad' },
  { href: '/leaderboard', label: 'Leaderboard' },
];

export function Header() {
  const { busy, tryDemo } = useTryDemo();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50 flex items-center justify-between px-4 pt-[max(env(safe-area-inset-top),14px)] md:px-8">
        <a
          href="#"
          className="brand-logo flex items-center gap-2 text-xl text-brand-lime md:text-2xl"
          aria-label="Possession home"
        >
          <Mark size={34} />
          <span className="hidden min-[380px]:inline">Possession</span>
        </a>
        <div className="flex items-center gap-2">
          <button type="button" onClick={tryDemo} disabled={!!busy} className="pill pill-fill min-h-[42px] px-5 text-sm">
            {busy === 'demo' ? 'Loading…' : 'Try the demo'}
          </button>
          <button
            type="button"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            className="grid h-[42px] w-[42px] place-items-center rounded-full bg-white/10 backdrop-blur"
          >
            <span className="relative block h-3 w-4">
              <span className={`absolute left-0 h-[2px] w-4 bg-white transition ${open ? 'top-[5px] rotate-45' : 'top-0'}`} />
              <span className={`absolute left-0 top-[5px] h-[2px] w-4 bg-white transition ${open ? 'opacity-0' : ''}`} />
              <span className={`absolute left-0 h-[2px] w-4 bg-white transition ${open ? 'top-[5px] -rotate-45' : 'top-[10px]'}`} />
            </span>
          </button>
        </div>
      </header>

      {open && (
        <nav
          aria-label="Menu"
          className="room fixed inset-0 z-40 flex flex-col justify-center gap-2 px-8"
          onClick={() => setOpen(false)}
        >
          <div aria-hidden className="glow-blob glow-purple left-[10%] top-[20%] h-[50vmin] w-[50vmin]" />
          {LINKS.map((l, k) =>
            l.href.startsWith('/') ? (
              <Link key={l.href} href={l.href} className="q-h1 screen-in relative text-[clamp(32px,7vw,72px)] text-white hover:text-brand-lime" style={{ animationDelay: `${k * 40}ms` }}>
                {l.label}
              </Link>
            ) : (
              <a key={l.href} href={l.href} className="q-h1 screen-in relative text-[clamp(32px,7vw,72px)] text-white hover:text-brand-lime" style={{ animationDelay: `${k * 40}ms` }}>
                {l.label}
              </a>
            ),
          )}
        </nav>
      )}
    </>
  );
}
