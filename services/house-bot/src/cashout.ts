/**
 * Whole-slip cash-out pricing. Used by /cashout-quote (what gets signed) and by live valuation
 * (cashOutNow on the squad channel), so the streamed number is what the quote would pay.
 */
import type { Side } from '@possession/shared';
import type { Lmsr } from './lmsr.js';
import { priceTrade } from './pricing.js';

export interface CashoutLegIn {
  legIndex: number;
  market: string;
  side: Side;
  /** Whole shares. */
  shares: number;
}

export interface CashoutLegPriced extends CashoutLegIn {
  /** 6-dp integer units. */
  shareUnits: bigint;
  usdcAmount: bigint;
  avg: number;
}

/**
 * Price every open leg as a full sell. Each leg's sell impact is applied to a copy of its
 * market's LMSR before the next leg is priced, so two picks on one market see each other.
 * Legs whose market has no book (or are at the price floor) are skipped.
 */
export function priceCashout(
  legs: CashoutLegIn[],
  book: (market: string) => Lmsr | undefined,
  spread: number,
): CashoutLegPriced[] {
  const copies = new Map<string, Lmsr>();
  const out: CashoutLegPriced[] = [];
  for (const leg of legs) {
    const base = copies.get(leg.market) ?? book(leg.market)?.clone();
    if (!base || !(leg.shares > 0)) continue;
    copies.set(leg.market, base);
    let p;
    try {
      p = priceTrade(base, { side: leg.side, action: 'sell', shares: leg.shares }, spread);
    } catch {
      continue;
    }
    base.apply(leg.side, -Number(p.shares) / 1e6);
    out.push({ ...leg, shareUnits: p.shares, usdcAmount: p.usdcAmount, avg: p.avgPrice });
  }
  return out;
}

export const sumUsdc = (legs: { usdcAmount: bigint }[]) =>
  legs.reduce((s, l) => s + l.usdcAmount, 0n);
