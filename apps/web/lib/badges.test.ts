import { test } from 'node:test';
import assert from 'node:assert/strict';
import { badgesFor } from './badges';

test('hat-trick, clean sheet, super sub, giant killer', () => {
  const ids = (legs: Parameters<typeof badgesFor>[0]) => badgesFor(legs).map((b) => b.id);
  assert.deepEqual(
    ids([
      { status: 'won', costUsdc: 10, shares: 12 },
      { status: 'won', costUsdc: 10, shares: 50 },
      { status: 'won', costUsdc: 10, shares: 20 },
      { status: 'sold', costUsdc: 10, shares: 20, soldUsdc: 14 },
    ]),
    ['hat-trick', 'clean-sheet', 'super-sub', 'giant-killer'],
  );
  assert.deepEqual(
    ids([
      { status: 'won', costUsdc: 10, shares: 12 },
      { status: 'lost', costUsdc: 10, shares: 30 },
      { status: 'sold', costUsdc: 10, shares: 20, soldUsdc: 8 },
    ]),
    [],
  );
  assert.deepEqual(ids([]), []);
});
