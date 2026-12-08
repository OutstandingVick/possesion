'use client';
/** Fixed header: logo, a filled CTA pill and a hamburger that opens a full-screen menu. */
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useTryDemo } from '../Landing';
import { DOCS_URL } from '@/lib/docs';
import { Mark } from '../Mark';

const LINKS = [
  { href: '#hero', label: 'Start' },
  { href: '#join', label: 'Friends' },
  { href: '#feature-pick', label: 'Gameplay' },
  { href: '#options', label: 'Slip' },
  { href: '/leaderboard', label: 'Board' },
  { href: DOCS_URL, label: 'Docs' },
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
          <a
            href={DOCS_URL}
            target="_blank"
            rel="noreferrer"
            className="pill min-h-[42px] px-4 text-sm text-white/85 hover:text-brand-lime max-[360px]:hidden"
          >
            Docs
          </a>
          <button type="button" onClick={tryDemo} disabled={!!busy} className="pill pill-fill min-h-[42px] px-5 text-sm">
            {busy === 'demo' ? 'Loading…' : 'Kick off'}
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
          className="menu-room fixed inset-0 z-40 grid place-items-center overflow-hidden px-6"
          onClick={() => setOpen(false)}
        >
          <div aria-hidden className="menu-floor" />
          <div aria-hidden className="menu-glow" />
          <ol className="menu-list relative">
            {LINKS.map((l, k) => {
              const cls = 'menu-link screen-in';
              const body = (
                <>
                  <span className="menu-num">{String(k + 1).padStart(2, '0')}</span>
                  {l.label}
                </>
              );
              return (
                <li key={l.href} style={{ animationDelay: `${k * 50}ms` }} className="screen-in">
                  {l.href.startsWith('/') ? (
                    <Link href={l.href} className={cls}>
                      {body}
                    </Link>
                  ) : (
                    <a
                      href={l.href}
                      className={cls}
                      {...(l.href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}
                    >
                      {body}
                    </a>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      )}
    </>
  );
}
