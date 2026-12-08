import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Lmsr } from './lmsr.js';
import { priceCashout, sumUsdc } from './cashout.js';
import { priceTrade } from './pricing.js';

const SPREAD = 0.02;

test('single leg prices exactly like a full sell quote', () => {
  const m = new Lmsr(100);
  m.anchor(0.4);
  const [leg] = priceCashout(
    [{ legIndex: 0, market: 'A', side: 'yes', shares: 30 }],
    () => m,
    SPREAD,
  );
  const direct = priceTrade(m, { side: 'yes', action: 'sell', shares: 30 }, SPREAD);
  assert.equal(leg!.usdcAmount, direct.usdcAmount);
  assert.equal(m.qYes, new Lmsr(100).b * Math.log(0.4 / 0.6), 'book is not mutated');
});

test('two picks on one market see each other (second sells into the first impact)', () => {
  const m = new Lmsr(100);
  m.anchor(0.5);
  const both = priceCashout(
    [
      { legIndex: 0, market: 'A', side: 'yes', shares: 40 },
      { legIndex: 1, market: 'A', side: 'yes', shares: 40 },
    ],
    () => m,
    SPREAD,
  );
  const alone = priceTrade(m, { side: 'yes', action: 'sell', shares: 40 }, SPREAD).usdcAmount;
  assert.equal(both[0]!.usdcAmount, alone);
  assert.ok(both[1]!.usdcAmount < alone);
  const whole = priceTrade(m, { side: 'yes', action: 'sell', shares: 80 }, SPREAD).usdcAmount;
  assert.ok(whole - sumUsdc(both) <= 2n, "same as one 80-share sell, up to rounding");
});

test('legs without a book are skipped', () => {
  const out = priceCashout(
    [{ legIndex: 3, market: 'gone', side: 'no', shares: 5 }],
    () => undefined,
    SPREAD,
  );
  assert.deepEqual(out, []);
});
