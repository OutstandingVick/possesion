import type { Scope, Stat } from '@possession/shared';

export type Rates = Record<Stat, { total: number; team: number }>;

export const MATCH_MINUTES = 90;

/** P(X >= k) for X ~ Poisson(lambda). */
export function poissonAtLeast(k: number, lambda: number): number {
  if (k <= 0) return 1;
  if (lambda <= 0) return 0;
  let term = Math.exp(-lambda); // P(X = 0)
  let cdf = term;
  for (let i = 1; i < k; i++) {
    term *= lambda / i;
    cdf += term;
  }
  return Math.min(1, Math.max(0, 1 - cdf));
}

/** P(final count >= threshold | current count, minute), with remaining events ~ Poisson(rate * minutesLeft / 90). */
export function fairValue(opts: {
  rates: Rates;
  stat: Stat;
  scope: Scope;
  threshold: number;
  current: number;
  minute: number;
}): number {
  const need = opts.threshold - opts.current;
  if (need <= 0) return 1;
  const per90 = opts.scope === 'total' ? opts.rates[opts.stat].total : opts.rates[opts.stat].team;
  const minutesLeft = Math.max(0, MATCH_MINUTES - opts.minute);
  return poissonAtLeast(need, (per90 * minutesLeft) / MATCH_MINUTES);
}
