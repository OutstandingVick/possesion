/** Live squad valuation: mark (mid prices) and cash-out (what selling every leg now would pay). */
import type { Side } from '@possession/shared';

export interface SquadLegState {
  market: string;
  side: Side;
  /** Whole shares (1 share pays 1 pUSDC). */
  shares: number;
  costUsdc: number;
  sold: boolean;
  soldUsdc: number;
}

export interface SquadState {
  pubkey: string;
  owner: string;
  matchState: string;
  squadId: number;
  legs: SquadLegState[];
  totalStake: number;
  status: 'active' | 'settled';
  /** Final payout once settled. */
  payout?: number;
  createdAt: number;
}

export type MarketOutcome = 'open' | 'resolvedYes' | 'resolvedNo';

export interface PriceSource {
  status(market: string): MarketOutcome | undefined;
  /** Mid price of `side` (0..1). */
  mid(market: string, side: Side): number;
  /** pUSDC a full sell of `shares` would pay now (0 if unsellable). */
  sellValue(market: string, side: Side, shares: number): number;
}

export interface LegValue {
  market: string;
  side: Side;
  shares: number;
  price: number;
  value: number;
  /** What selling this leg now would pay (sold: the sale; resolved: the payout). */
  cashOut: number;
  costUsdc: number;
  status: 'open' | 'won' | 'lost' | 'sold';
}

export interface SquadValuation {
  markValue: number;
  cashOutValue: number;
  pnlPct: number;
  legs: LegValue[];
}

const round = (n: number, dp = 4) => Number(n.toFixed(dp));

/**
 * mark value = Σ unsold shares × current mid (1/0 once resolved) + Σ sold_usdc
 * cash-out   = Σ sell-quote value of unsold open legs + resolved payouts + Σ sold_usdc
 * Settled squads use the final payout (+ sold legs) for both.
 */
export function valueSquad(squad: SquadState, prices: PriceSource): SquadValuation {
  let mark = 0;
  let cash = 0;
  const legs: LegValue[] = squad.legs.map((leg) => {
    if (leg.sold) {
      mark += leg.soldUsdc;
      cash += leg.soldUsdc;
      return {
        market: leg.market,
        side: leg.side,
        shares: leg.shares,
        price: 0,
        value: round(leg.soldUsdc),
        cashOut: round(leg.soldUsdc),
        costUsdc: leg.costUsdc,
        status: 'sold',
      };
    }
    const status = prices.status(leg.market) ?? 'open';
    if (status !== 'open') {
      const won = (status === 'resolvedYes') === (leg.side === 'yes');
      const value = won ? leg.shares : 0;
      mark += value;
      cash += value;
      return {
        market: leg.market,
        side: leg.side,
        shares: leg.shares,
        price: won ? 1 : 0,
        value: round(value),
        cashOut: round(value),
        costUsdc: leg.costUsdc,
        status: won ? 'won' : 'lost',
      };
    }
    const price = prices.mid(leg.market, leg.side);
    const value = leg.shares * price;
    const cashOut = prices.sellValue(leg.market, leg.side, leg.shares);
    mark += value;
    cash += cashOut;
    return {
      market: leg.market,
      side: leg.side,
      shares: leg.shares,
      price: round(price),
      value: round(value),
      cashOut: round(cashOut),
      costUsdc: leg.costUsdc,
      status: 'open',
    };
  });
  if (squad.status === 'settled' && squad.payout !== undefined) {
    const sold = squad.legs.reduce((s, l) => s + (l.sold ? l.soldUsdc : 0), 0);
    mark = cash = squad.payout + sold;
  }
  const pnlPct = squad.totalStake > 0 ? ((mark - squad.totalStake) / squad.totalStake) * 100 : 0;
  return { markValue: round(mark), cashOutValue: round(cash), pnlPct: round(pnlPct, 2), legs };
}
