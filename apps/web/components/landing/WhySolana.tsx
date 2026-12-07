'use client';
/** Why Solana, as a high-score table. */
import { CountUp } from './CountUp';

const ROWS = [
  { label: 'Legs per squad, one transaction', node: <CountUp to={5} /> },
  { label: 'Seconds per Solana slot', node: <CountUp to={0.4} decimals={1} suffix="s" /> },
  { label: 'Network fee per squad, about', node: <CountUp to={0.001} decimals={3} prefix="$" /> },
  { label: 'Oracle events signed on-chain', node: <CountUp to={100} suffix="%" /> },
];

export function WhySolana() {
  return (
    <section aria-label="Why Solana" className="mx-auto w-full max-w-[440px] px-5 py-14">
      <p className="brand-text text-xs font-bold uppercase tracking-[0.3em] text-brand-purple-soft">
        High scores
      </p>
      <h2 className="brand-display chrome-text mt-2 text-[34px]">Built on Solana</h2>
      <div className="crt mt-6 rounded-[20px] p-5">
        <ol className="relative flex flex-col gap-3">
          {ROWS.map((r, i) => (
            <li
              key={r.label}
              className="flex items-baseline gap-3 border-b border-dashed border-white/10 pb-3 last:border-0 last:pb-0"
            >
              <span className="brand-logo text-lg text-brand-purple-soft">{i + 1}</span>
              <span className="brand-text flex-1 text-sm text-white/80">{r.label}</span>
              <span className="brand-display lime-text text-2xl">{r.node}</span>
            </li>
          ))}
        </ol>
      </div>
      <p className="brand-text mt-3 text-xs text-white/40">Devnet figures. RPC by OrbitFlare.</p>
    </section>
  );
}
