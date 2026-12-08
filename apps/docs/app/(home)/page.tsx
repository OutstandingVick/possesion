import Link from 'next/link';
import { Mark } from '@/components/mark';
import { appUrl, explorer, PROGRAM_ID, tagline } from '@/lib/shared';

const SECTIONS = [
  {
    href: '/docs/getting-started/demo',
    label: 'Start',
    title: 'Try the demo',
    body: 'A burner wallet, 100 pUSDC and a live replay. No install.',
  },
  {
    href: '/docs/how-it-works/slips',
    label: 'Learn',
    title: 'How it works',
    body: 'Slips, live pricing, selling a pick vs cashing out, claiming.',
  },
  {
    href: '/docs/architecture',
    label: 'Build',
    title: 'Architecture',
    body: 'Signed oracle, Poisson + LMSR market maker, trust model.',
  },
  {
    href: '/docs/reference/program',
    label: 'Reference',
    title: 'Program & API',
    body: 'Every account, instruction, endpoint and WebSocket message.',
  },
];

const STEPS = [
  ['Pick', 'Back or fade up to five live moments.'],
  ['Lock', 'One Solana transaction, one signed quote.'],
  ['Watch', 'Every goal, card and minute re-prices your slip.'],
  ['Cash out', 'Sell a pick, the whole slip, or claim at full time.'],
];

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col">
      <section className="hero-grid relative overflow-hidden border-b border-fd-border">
        <div className="mx-auto flex max-w-5xl flex-col items-center px-6 pb-20 pt-20 text-center sm:pt-28">
          <Mark size={64} className="drop-shadow-[0_0_24px_rgba(242,255,73,0.35)]" />
          <p className="mt-6 font-mono text-xs uppercase tracking-[0.25em] text-brand-purple-soft">
            Possession documentation
          </p>
          <h1 className="mt-4 font-display text-4xl uppercase leading-[1.05] text-fd-foreground sm:text-6xl">
            {tagline}
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-fd-muted-foreground">
            A live football prediction slip on Solana. Split your stake across moments, lock them in one transaction,
            and trade out at the live price as the match unfolds.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/docs"
              className="glow-lime rounded-full bg-brand-lime px-6 py-3 font-bold text-brand-black transition hover:brightness-110"
            >
              Read the docs
            </Link>
            <a
              href={appUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-full border border-brand-purple-soft/50 px-6 py-3 font-bold text-brand-purple-soft transition hover:border-brand-lime hover:text-brand-lime"
            >
              Try the demo ↗
            </a>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-5xl px-6 py-16">
        <ol className="grid gap-4 sm:grid-cols-4">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="rounded-xl border border-fd-border bg-fd-card p-4">
              <p className="font-mono text-xs text-brand-lime">0{i + 1}</p>
              <p className="mt-2 font-display text-lg uppercase">{t}</p>
              <p className="mt-1 text-sm text-fd-muted-foreground">{d}</p>
            </li>
          ))}
        </ol>

        <div className="mt-12 grid gap-4 sm:grid-cols-2">
          {SECTIONS.map((s) => (
            <Link
              key={s.href}
              href={s.href}
              className="group rounded-2xl border border-fd-border bg-fd-card p-6 transition hover:border-brand-purple"
            >
              <p className="font-mono text-[11px] uppercase tracking-widest text-brand-purple-soft">{s.label}</p>
              <p className="mt-2 font-display text-2xl uppercase group-hover:text-brand-lime">{s.title}</p>
              <p className="mt-2 text-fd-muted-foreground">{s.body}</p>
            </Link>
          ))}
        </div>

        <p className="mt-12 text-center font-mono text-xs text-fd-muted-foreground">
          Program on devnet:{' '}
          <a
            href={explorer('address', PROGRAM_ID)}
            target="_blank"
            rel="noreferrer"
            className="text-brand-purple-soft underline decoration-dotted underline-offset-4 hover:text-brand-lime"
          >
            {PROGRAM_ID}
          </a>
        </p>
      </section>
    </main>
  );
}
