'use client';
/**
 * LMSR / Poisson playground. Runs the house bot's own pricing code
 * (services/house-bot/src/{poisson,lmsr,pricing}.ts and config/rates.json), not a copy.
 */
import { useMemo, useState } from 'react';
import { Lmsr } from '@possession/house-bot/lmsr';
import { fairValue, MATCH_MINUTES, type Rates } from '@possession/house-bot/poisson';
import { priceTrade } from '@possession/house-bot/pricing';
import ratesJson from '@possession/house-bot/rates.json';

const RATES = ratesJson as unknown as Rates;
type Stat = 'goals' | 'cards' | 'corners' | 'shotsOnTarget';
type Scope = 'total' | 'home' | 'away';
const STATS: Stat[] = ['goals', 'cards', 'corners', 'shotsOnTarget'];

function Slider(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  fmt?: (v: number) => string;
}) {
  const id = `pg-${props.label.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="flex justify-between font-mono text-xs text-fd-muted-foreground">
        <span className="uppercase tracking-wider">{props.label}</span>
        <span className="text-fd-foreground">{props.fmt ? props.fmt(props.value) : props.value}</span>
      </label>
      <input
        id={id}
        type="range"
        min={props.min}
        max={props.max}
        step={props.step ?? 1}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
        className="w-full accent-[#f2ff49]"
      />
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'lime' | 'purple' }) {
  return (
    <div className="rounded-lg border border-fd-border bg-fd-background/60 p-3">
      <p className="font-mono text-[10px] uppercase tracking-wider text-fd-muted-foreground">{label}</p>
      <p
        className={`mt-1 font-mono text-lg ${tone === 'lime' ? 'text-brand-lime' : tone === 'purple' ? 'text-brand-purple-soft' : 'text-fd-foreground'}`}
      >
        {value}
      </p>
    </div>
  );
}

export function Playground() {
  const [b, setB] = useState(200);
  const [minute, setMinute] = useState(30);
  const [current, setCurrent] = useState(1);
  const [threshold, setThreshold] = useState(3);
  const [usdc, setUsdc] = useState(20);
  const [spread, setSpread] = useState(0.02);
  const [stat, setStat] = useState<Stat>('goals');
  const [scope, setScope] = useState<Scope>('total');
  const [side, setSide] = useState<'yes' | 'no'>('yes');

  const r = useMemo(() => {
    const fair = fairValue({ rates: RATES, stat, scope, threshold, current, minute });
    const resolved = current >= threshold;
    const lmsr = new Lmsr(b);
    lmsr.anchor(fair);
    const yes = lmsr.priceYes();
    let trade: { shares: number; cost: number; avg: number } | null = null;
    let err: string | null = null;
    if (!resolved) {
      try {
        const t = priceTrade(lmsr, { side, action: 'buy', usdc }, spread);
        trade = {
          shares: Number(t.shares) / 1e6,
          cost: Number(t.usdcAmount) / 1e6,
          avg: t.avgPrice,
        };
      } catch (e) {
        err = e instanceof Error ? e.message : String(e);
      }
    }
    const after = lmsr.clone();
    if (trade) after.apply(side, trade.shares);
    // YES price over the rest of the match if nothing else happens (time decay).
    const curve = Array.from({ length: MATCH_MINUTES + 1 }, (_, m) => {
      const f = fairValue({ rates: RATES, stat, scope, threshold, current, minute: m });
      const l = new Lmsr(b);
      l.anchor(f);
      return l.priceYes();
    });
    return { fair, yes, resolved, trade, err, afterYes: after.priceYes(), curve };
  }, [b, minute, current, threshold, usdc, spread, stat, scope, side]);

  const pct = (p: number) => `${(p * 100).toFixed(1)}%`;
  const W = 300;
  const H = 70;
  const path = r.curve
    .map((p, i) => `${i ? 'L' : 'M'}${((i / MATCH_MINUTES) * W).toFixed(1)},${(H - p * H).toFixed(1)}`)
    .join(' ');
  const mx = (minute / MATCH_MINUTES) * W;

  return (
    <div className="not-prose my-6 rounded-2xl border border-brand-purple/40 bg-fd-card p-5 shadow-[0_0_40px_rgb(99_49_216/0.18)]">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="font-mono text-[10px] uppercase tracking-widest text-brand-lime">Playground</span>
        <span className="text-sm text-fd-muted-foreground">
          {scope === 'total' ? 'Total' : scope === 'home' ? 'Home' : 'Away'} {stat} ≥ {threshold}
        </span>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <select
          aria-label="Stat"
          value={stat}
          onChange={(e) => setStat(e.target.value as Stat)}
          className="rounded-md border border-fd-border bg-fd-background px-2 py-1 font-mono text-xs"
        >
          {STATS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          aria-label="Scope"
          value={scope}
          onChange={(e) => setScope(e.target.value as Scope)}
          className="rounded-md border border-fd-border bg-fd-background px-2 py-1 font-mono text-xs"
        >
          <option value="total">total</option>
          <option value="home">home</option>
          <option value="away">away</option>
        </select>
        <div role="group" aria-label="Side" className="flex overflow-hidden rounded-md border border-fd-border">
          {(['yes', 'no'] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={side === s}
              onClick={() => setSide(s)}
              className={`px-3 py-1 font-mono text-xs uppercase ${side === s ? 'bg-brand-lime text-brand-black' : 'text-fd-muted-foreground'}`}
            >
              {s === 'yes' ? 'Back' : 'Fade'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Slider label="Liquidity b" value={b} min={20} max={1000} step={10} onChange={setB} />
        <Slider label="Minute" value={minute} min={0} max={90} onChange={setMinute} fmt={(v) => `${v}'`} />
        <Slider label="Current count" value={current} min={0} max={12} onChange={setCurrent} />
        <Slider label="Threshold" value={threshold} min={1} max={12} onChange={setThreshold} />
        <Slider label="Buy" value={usdc} min={1} max={200} onChange={setUsdc} fmt={(v) => `$${v}`} />
        <Slider
          label="Spread"
          value={spread}
          min={0}
          max={0.1}
          step={0.005}
          onChange={setSpread}
          fmt={(v) => `${(v * 100).toFixed(1)}%`}
        />
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Poisson fair" value={pct(r.fair)} />
        <Stat label="LMSR YES" value={r.resolved ? 'resolved' : pct(r.yes)} tone="lime" />
        <Stat
          label={`Shares for $${usdc}`}
          value={r.trade ? r.trade.shares.toFixed(2) : '—'}
          tone="purple"
        />
        <Stat
          label="Avg price · after"
          value={r.trade ? `${r.trade.avg.toFixed(3)} · ${pct(r.afterYes)}` : '—'}
        />
      </div>
      {r.err && <p className="mt-2 font-mono text-xs text-down">{r.err}</p>}
      {r.trade && (
        <p className="mt-2 font-mono text-xs text-fd-muted-foreground">
          You pay ${r.trade.cost.toFixed(2)} (LMSR cost × {(1 + spread).toFixed(3)}). Each share pays $1 if{' '}
          {side === 'yes' ? 'it happens' : 'it does not'}: max payout ${r.trade.shares.toFixed(2)}.
        </p>
      )}

      <div className="mt-5">
        <p className="mb-1 font-mono text-[10px] uppercase tracking-wider text-fd-muted-foreground">
          YES price by minute if nothing else happens
        </p>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-20 w-full" role="img" aria-label="YES price curve over the match">
          <line x1="0" y1={H / 2} x2={W} y2={H / 2} stroke="rgb(166 140 245 / 0.2)" strokeDasharray="3 3" />
          <path d={path} fill="none" stroke="#a68cf5" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          <line x1={mx} y1="0" x2={mx} y2={H} stroke="#f2ff49" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
    </div>
  );
}
