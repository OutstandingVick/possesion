import type { Side, TradeAction } from '@possession/shared';
import { PRICE_CAP, PRICE_FLOOR, type Lmsr } from './lmsr.js';

const UNITS = 1_000_000;

export interface PriceRequest {
  side: Side;
  action: TradeAction;
  /** Exactly one of shares / usdc (whole units, e.g. 20 = 20 pUSDC). */
  shares?: number;
  usdc?: number;
}

export interface PricedTrade {
  /** 6-decimal integer units. */
  shares: bigint;
  usdcAmount: bigint;
  /** Average price per share including spread. */
  avgPrice: number;
}

/**
 * LMSR cost with spread: buyers pay cost * (1 + spread), sellers receive proceeds * (1 - spread).
 * Rounds in the house's favour (shares down, buy cost up, sell proceeds down).
 */
export function priceTrade(lmsr: Lmsr, req: PriceRequest, spread: number): PricedTrade {
  if ((req.shares === undefined) === (req.usdc === undefined)) {
    throw new Error('Provide exactly one of shares or usdc');
  }
  const p = lmsr.price(req.side);
  if (req.action === 'buy' && p >= PRICE_CAP + 1e-9)
    throw new Error('Price is at the cap; no buys');
  if (req.action === 'sell' && p <= PRICE_FLOOR - 1e-9)
    throw new Error('Price is at the floor; no sells');

  let shares: number;
  if (req.shares !== undefined) {
    shares = req.shares;
  } else if (req.action === 'buy') {
    shares = lmsr.sharesForBudget(req.side, req.usdc!, 1 + spread);
  } else {
    // sell for a target payout: invert proceeds by bisection
    let lo = 0;
    let hi = 1;
    while (lmsr.sellProceeds(req.side, hi) * (1 - spread) < req.usdc! && hi < 1e9) hi *= 2;
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      if (lmsr.sellProceeds(req.side, mid) * (1 - spread) <= req.usdc!) lo = mid;
      else hi = mid;
    }
    shares = lo;
  }
  if (!(shares > 0)) throw new Error('Trade size is zero');

  // Exact share counts (e.g. selling a whole squad leg) round to the nearest unit; budgets round down.
  const shareUnits = BigInt(
    req.shares !== undefined ? Math.round(shares * UNITS) : Math.floor(shares * UNITS),
  );
  const exactShares = Number(shareUnits) / UNITS;
  const usdc =
    req.action === 'buy'
      ? Math.ceil(lmsr.buyCost(req.side, exactShares) * (1 + spread) * UNITS)
      : Math.floor(lmsr.sellProceeds(req.side, exactShares) * (1 - spread) * UNITS);
  const usdcAmount = BigInt(Math.max(0, usdc));
  return { shares: shareUnits, usdcAmount, avgPrice: Number(usdcAmount) / Number(shareUnits) };
}
