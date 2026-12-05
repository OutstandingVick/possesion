import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Throttle } from './throttle.js';

test('per-key sliding window', () => {
  let now = 0;
  const t = new Throttle(2, 1000, () => now);
  assert.equal(t.take('a'), true);
  assert.equal(t.take('a'), true);
  assert.equal(t.take('a'), false);
  assert.equal(t.take('b'), true);
  now = 1001;
  assert.equal(t.take('a'), true);
});
