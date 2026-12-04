import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RateLimiter } from './funder.js';

test('per-IP limit and daily cap over a sliding 24h window', () => {
  let now = 0;
  const rl = new RateLimiter({ perIpPerDay: 2, dailyCap: 3 }, () => now);
  rl.check('a');
  rl.record('a');
  rl.check('a');
  rl.record('a');
  assert.throws(() => rl.check('a'), /this network/);
  rl.check('b');
  rl.record('b');
  assert.throws(() => rl.check('c'), /out for today/);
  now += 24 * 60 * 60 * 1000 + 1;
  rl.check('a');
  rl.check('c');
});
