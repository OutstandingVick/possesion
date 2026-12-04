import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fairValue, poissonAtLeast, type Rates } from './poisson.js';

const rates: Rates = {
  goals: { total: 2.8, team: 1.4 },
  cards: { total: 4, team: 2 },
  corners: { total: 10, team: 5 },
  shotsOnTarget: { total: 8.5, team: 4.25 },
};

const close = (a: number, b: number, eps = 1e-9) =>
  assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('poissonAtLeast matches closed forms', () => {
  close(poissonAtLeast(0, 2), 1);
  close(poissonAtLeast(1, 2), 1 - Math.exp(-2));
  close(poissonAtLeast(2, 2), 1 - Math.exp(-2) * (1 + 2));
  close(poissonAtLeast(3, 0), 0);
});

test('fair value: threshold already reached is certain', () => {
  assert.equal(
    fairValue({ rates, stat: 'goals', scope: 'total', threshold: 3, current: 3, minute: 70 }),
    1,
  );
});

test('fair value: no time left and not reached is impossible', () => {
  assert.equal(
    fairValue({ rates, stat: 'goals', scope: 'total', threshold: 3, current: 2, minute: 90 }),
    0,
  );
});

test('fair value at kickoff uses the full per-90 rate', () => {
  close(
    fairValue({ rates, stat: 'goals', scope: 'total', threshold: 3, current: 0, minute: 0 }),
    poissonAtLeast(3, 2.8),
  );
  close(
    fairValue({ rates, stat: 'goals', scope: 'away', threshold: 1, current: 0, minute: 45 }),
    poissonAtLeast(1, 0.7),
  );
});

test('fair value falls as time runs out and rises with the count', () => {
  const at = (minute: number, current: number) =>
    fairValue({ rates, stat: 'cards', scope: 'total', threshold: 5, current, minute });
  assert.ok(at(10, 1) > at(60, 1));
  assert.ok(at(60, 3) > at(60, 1));
});
