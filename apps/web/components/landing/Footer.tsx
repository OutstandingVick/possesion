import Link from 'next/link';

export function Footer() {
  return (
    <footer className="mx-auto w-full max-w-[440px] px-5 pb-[max(env(safe-area-inset-bottom),24px)] text-center">
      <p className="brand-logo text-2xl text-brand-lime">Possession</p>
      <p className="brand-text mt-1 text-xs text-white/45">
        Solana devnet demo. Play money only. Game over is just a new match.
      </p>
      <nav className="brand-text mt-3 flex justify-center gap-4 text-xs font-bold text-white/60">
        <Link href="/leaderboard">Leaderboard</Link>
        <a href="https://github.com/OutstandingVick/possesion" target="_blank" rel="noreferrer">
          GitHub
        </a>
        <a
          href="https://explorer.solana.com/address/6Ji6N6pzAPfRTRKTFhzFLZpjkz2f7JHwtDnJPTEz95zS?cluster=devnet"
          target="_blank"
          rel="noreferrer"
        >
          Program
        </a>
      </nav>
    </footer>
  );
}
