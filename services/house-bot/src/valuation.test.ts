import { test } from 'node:test';
import assert from 'node:assert/strict';
import { valueSquad, type PriceSource, type SquadState } from './valuation.js';

const squad = (over: Partial<SquadState> = {}): SquadState => ({
  pubkey: 'S',
  owner: 'O',
  matchState: 'M',
  squadId: 1,
  totalStake: 100,
  status: 'active',
  createdAt: 0,
  legs: [
    { market: 'a', side: 'yes', shares: 40, costUsdc: 20, sold: false, soldUsdc: 0 },
    { market: 'b', side: 'no', shares: 25, costUsdc: 20, sold: false, soldUsdc: 0 },
    { market: 'c', side: 'yes', shares: 50, costUsdc: 20, sold: true, soldUsdc: 12 },
    { market: 'd', side: 'yes', shares: 30, costUsdc: 20, sold: false, soldUsdc: 0 },
    { market: 'e', side: 'no', shares: 22, costUsdc: 20, sold: false, soldUsdc: 0 },
  ],
  ...over,
});

const prices: PriceSource = {
  status: (m) => ({ d: 'resolvedYes', e: 'resolvedYes' })[m as 'd'] ?? 'open',
  mid: (m, side) => {
    const yes = m === 'a' ? 0.6 : 0.2;
    return side === 'yes' ? yes : 1 - yes;
  },
  sellValue: (_m, _side, shares) => shares * 0.5,
};

test('mark value: open legs at mid, resolved legs at 1/0, sold legs at proceeds', () => {
  const v = valueSquad(squad(), prices);
  // a: 40*0.6=24, b: 25*0.8=20, c: sold 12, d: won 30, e: lost 0
  assert.equal(v.markValue, 86);
  assert.equal(v.pnlPct, -14);
  assert.deepEqual(
    v.legs.map((l) => l.status),
    ['open', 'open', 'sold', 'won', 'lost'],
  );
  assert.deepEqual(
    v.legs.map((l) => l.value),
    [24, 20, 12, 30, 0],
  );
});

test('cash-out value uses sell quotes for open legs', () => {
  const v = valueSquad(squad(), prices);
  // a: 20, b: 12.5, c: 12, d: 30, e: 0
  assert.equal(v.cashOutValue, 74.5);
});

test('settled squads use the final payout', () => {
  const v = valueSquad(squad({ status: 'settled', payout: 95 }), prices);
  assert.equal(v.markValue, 107);
  assert.equal(v.cashOutValue, 107);
  assert.equal(v.pnlPct, 7);
});
