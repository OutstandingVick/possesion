import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assess } from './treasury.js';

test('treasury guard thresholds: 0.3 SOL and 5,000 pUSDC', () => {
  assert.deepEqual(assess(0.5, 10_000), { ok: true, low: [] });
  assert.equal(assess(0.29, 10_000).ok, false);
  assert.equal(assess(0.5, 4_999).ok, false);
  assert.equal(assess(0.1, 10).low.length, 2);
});
