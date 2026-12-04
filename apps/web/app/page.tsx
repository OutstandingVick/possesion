import Link from 'next/link';
import { LandingCtas } from '@/components/Landing';

const STEPS = [
  {
    n: '01',
    title: 'Split your stake',
    body: 'Pick up to 5 match moments. One tap, one transaction.',
    icon: '🧩',
  },
  {
    n: '02',
    title: 'Every moment moves your value',
    body: 'Goals, cards, the clock. Your squad reprices live.',
    icon: '📈',
  },
  {
    n: '03',
    title: 'Sell anytime',
    body: 'Cash out a player mid-match or ride it to full time.',
    icon: '💸',
  },
];

export default function Landing() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col px-5 pb-8 pt-[max(env(safe-area-inset-top),20px)]">
      <nav className="flex items-center justify-between">
        <span className="font-display text-xl font-extrabold tracking-wider">
          POSSESSION<span className="text-lime">.</span>
        </span>
        <Link href="/leaderboard" className="text-sm text-white/60">
          Leaderboard
        </Link>
      </nav>

      <section className="pitch-bg relative mt-4 overflow-hidden rounded-[32px] border border-white/10 px-6 pb-6 pt-7">
        <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full border-[3px] border-white/10" />
        <div className="pointer-events-none absolute -bottom-16 left-1/2 h-32 w-56 -translate-x-1/2 rounded-t-full border-[3px] border-white/10" />
        <span className="inline-flex items-center gap-2 rounded-full bg-ink/60 px-3 py-1 text-xs font-bold uppercase tracking-widest text-lime">
          <span className="live-dot h-2 w-2 rounded-full bg-down" /> Live on Solana devnet
        </span>
        <h1 className="font-display mt-4 text-[54px] font-extrabold leading-[0.88]">
          Don&apos;t bet on the match.
          <br />
          <span className="text-lime">Own it.</span>
        </h1>
        <p className="mt-3 max-w-[30ch] text-[15px] text-white/75">
          Build a squad of live football moments. Watch it rise and fall with every kick.
        </p>
      </section>

      <ol className="mt-4 flex flex-col gap-2">
        {STEPS.map((s) => (
          <li
            key={s.n}
            className="flex items-center gap-3 rounded-2xl border border-white/8 bg-white/[0.04] p-3"
          >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-pitch-700 text-2xl">
              {s.icon}
            </span>
            <div>
              <p className="font-display text-xl font-extrabold leading-tight">
                <span className="mr-2 text-lime">{s.n}</span>
                {s.title}
              </p>
              <p className="text-sm text-white/60">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-auto pt-4">
        <LandingCtas />
      </div>
    </main>
  );
}
