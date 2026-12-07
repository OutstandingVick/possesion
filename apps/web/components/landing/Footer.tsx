import Link from 'next/link';
import { Mark } from '../Mark';

export function Footer() {
  return (
    <footer className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-4 border-t border-white/10 px-6 pb-[max(env(safe-area-inset-bottom),28px)] pt-8 md:flex-row">
      <p className="brand-logo flex items-center gap-2 text-2xl text-brand-lime">
        <Mark size={36} />
        Possession
      </p>
      <nav className="brand-text flex gap-6 text-sm font-bold text-white/60">
        <Link href="/leaderboard" className="hover:text-white">Leaderboard</Link>
        <a href="https://github.com/OutstandingVick/possesion" target="_blank" rel="noreferrer" className="hover:text-white">
          GitHub
        </a>
        <a
          href="https://explorer.solana.com/address/6Ji6N6pzAPfRTRKTFhzFLZpjkz2f7JHwtDnJPTEz95zS?cluster=devnet"
          target="_blank"
          rel="noreferrer"
          className="hover:text-white"
        >
          Program
        </a>
      </nav>
      <p className="brand-text text-xs text-white/40">Solana devnet demo. Play money only.</p>
    </footer>
  );
}
