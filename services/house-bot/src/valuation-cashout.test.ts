import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Lmsr } from './lmsr.js';
import { priceCashout } from './cashout.js';
import { valueSquad, type PriceSource, type SquadState } from './valuation.js';

const SPREAD = 0.02;

test('cashOutNow is exactly what /cashout-quote would pay, and skips resolved picks', () => {
  const a = new Lmsr(100);
  a.anchor(0.55);
  const books: Record<string, Lmsr> = { A: a };
  const status: Record<string, 'open' | 'resolvedYes'> = { A: 'open', W: 'resolvedYes' };
  const prices: PriceSource = {
    status: (m) => status[m],
    mid: (m, side) => (side === 'yes' ? books[m]!.priceYes() : 1 - books[m]!.priceYes()),
    sellValue: () => 999, // must not be used when cashout() exists
    cashout: (legs) =>
      new Map(
        priceCashout(legs, (m) => books[m], SPREAD).map((l) => [
          l.legIndex,
          Number(l.usdcAmount) / 1e6,
        ]),
      ),
  };
  const squad: SquadState = {
    pubkey: 'S',
    owner: 'O',
    matchState: 'M',
    squadId: 1,
    status: 'active',
    totalStake: 30,
    createdAt: 0,
    legs: [
      { market: 'A', side: 'yes', shares: 20, costUsdc: 10, sold: false, soldUsdc: 0 },
      { market: 'A', side: 'yes', shares: 15, costUsdc: 10, sold: false, soldUsdc: 0 },
      { market: 'W', side: 'yes', shares: 12, costUsdc: 10, sold: false, soldUsdc: 0 },
    ],
  };
  const v = valueSquad(squad, prices);
  const quoted = priceCashout(
    [
      { legIndex: 0, market: 'A', side: 'yes', shares: 20 },
      { legIndex: 1, market: 'A', side: 'yes', shares: 15 },
    ],
    (m) => books[m],
    SPREAD,
  ).reduce((s, l) => s + Number(l.usdcAmount) / 1e6, 0);
  assert.equal(v.cashOutNow, Number(quoted.toFixed(4)));
  assert.equal(v.cashOutLegs, 2);
  // the resolved winner is not sold, but still counts toward the slip's total cash value
  assert.equal(v.legs[2]!.status, 'won');
  assert.equal(v.cashOutValue, Number((quoted + 12).toFixed(4)));
});
