import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Ticker, minuteAt } from './ticker.js';

test('minuteAt scales wall time by speed', () => {
  assert.equal(minuteAt(0, 0, 10), 0);
  assert.equal(minuteAt(5_999, 0, 10), 0);
  assert.equal(minuteAt(6_000, 0, 10), 1);
  assert.equal(minuteAt(60_000, 30, 10), 40);
});

test('ticker emits every minute once, in order, and stops at full time', async () => {
  const seen: number[] = [];
  // 90 minutes in ~90 ms
  const t = new Ticker({ speed: 60_000, fromMinute: 0, until: 90, onTick: (m) => seen.push(m) });
  t.begin();
  await new Promise((r) => setTimeout(r, 400));
  t.stop();
  assert.equal(seen[0], 0);
  assert.equal(seen.at(-1), 90);
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i]! > seen[i - 1]!);
});
