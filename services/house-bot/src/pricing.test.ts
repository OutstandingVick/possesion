import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Lmsr } from './lmsr.js';
import { priceTrade } from './pricing.js';

test('buy by usdc never exceeds the budget and includes the spread', () => {
  const m = new Lmsr(200);
  m.anchor(0.4);
  const t = priceTrade(m, { side: 'yes', action: 'buy', usdc: 20 }, 0.02);
  assert.ok(t.usdcAmount <= 20_000_000n);
  assert.ok(t.usdcAmount >= 19_999_000n);
  assert.ok(t.avgPrice > 0.4 * 1.02 - 1e-6, 'avg price includes spread and slippage');
});

test('sell proceeds are below the buy cost of the same shares (spread)', () => {
  const m = new Lmsr(200);
  m.anchor(0.5);
  const buy = priceTrade(m, { side: 'no', action: 'buy', shares: 30 }, 0.02);
  m.apply('no', 30);
  const sell = priceTrade(m, { side: 'no', action: 'sell', shares: 30 }, 0.02);
  assert.equal(buy.shares, 30_000_000n);
  assert.ok(sell.usdcAmount < buy.usdcAmount);
});

test('requires exactly one of shares or usdc', () => {
  const m = new Lmsr(200);
  assert.throws(() => priceTrade(m, { side: 'yes', action: 'buy' }, 0.02));
  assert.throws(() => priceTrade(m, { side: 'yes', action: 'buy', shares: 1, usdc: 1 }, 0.02));
});
