import { test } from 'node:test';
import assert from 'node:assert/strict';
import { badgesFor, progressFor } from './badges';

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

test('progressFor counts the longest winning streak and levels up', () => {
  const p = progressFor(
    [
      { status: 'won', costUsdc: 2, shares: 4 },
      { status: 'won', costUsdc: 2, shares: 4 },
      { status: 'lost', costUsdc: 2, shares: 4 },
      { status: 'won', costUsdc: 2, shares: 4 },
    ],
    50,
    1,
  );
  assert.equal(p.streak, 2);
  assert.ok(p.xp > 250);
  assert.equal(p.level, Math.floor(p.xp / 250) + 1);
  assert.ok(p.toNext >= 0 && p.toNext < 1);
});

test('walked away: whole slip cashed out in profit', () => {
  const ids = (legs: Parameters<typeof badgesFor>[0], cashedOut: boolean) =>
    badgesFor(legs, { cashedOut }).map((b) => b.id);
  const sold = [
    { status: 'sold' as const, costUsdc: 10, shares: 20, soldUsdc: 9 },
    { status: 'sold' as const, costUsdc: 10, shares: 20, soldUsdc: 13 },
  ];
  assert.ok(ids(sold, true).includes('walked-away'));
  assert.ok(!ids(sold, false).includes('walked-away'), 'needs the one-tx cash out');
  assert.ok(
    !ids([{ status: 'sold', costUsdc: 10, shares: 20, soldUsdc: 8 }], true).includes('walked-away'),
    'not in profit',
  );
  assert.ok(
    !ids([...sold, { status: 'won', costUsdc: 5, shares: 9 }], true).includes('walked-away'),
    'a pick rode to full time',
  );
});
