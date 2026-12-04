import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Book, type MatchSnapshot } from './book.js';
import type { Rates } from './poisson.js';

const rates: Rates = {
  goals: { total: 2.8, team: 1.4 },
  cards: { total: 4, team: 2 },
  corners: { total: 10, team: 5 },
  shotsOnTarget: { total: 8.5, team: 4.25 },
};
const zero = { goals: 0, cards: 0, corners: 0, shotsOnTarget: 0 };
const snap = (over: Partial<MatchSnapshot>): MatchSnapshot => ({
  status: 'live',
  minute: 0,
  lastSeq: 0,
  home: { ...zero },
  away: { ...zero },
  ...over,
});

test('re-anchors to fair value after each event, overriding fills', () => {
  const book = new Book(rates, 200, { home: 'H', away: 'A' });
  const m = book.upsert(
    'm1',
    { marketId: 1, stat: 'goals', scope: 'total', threshold: 3 },
    'open',
    0,
  );
  book.sync(snap({}));
  const kickoff = book.view(m).yesPrice;
  book.applyFill('m1', 'yes', 'buy', 100);
  assert.ok(book.view(m).yesPrice > kickoff, 'fill moves price');
  book.sync(snap({ lastSeq: 1, minute: 10, home: { ...zero, goals: 1 } }));
  assert.ok(
    Math.abs(m.lmsr.price('yes') - Math.min(0.99, Math.max(0.01, m.fair))) < 1e-9,
    'rebalanced to fair',
  );
  assert.ok(m.fair > kickoff, 'a goal raises P(total >= 3)');
});

test('resolved markets show 1/0 prices', () => {
  const book = new Book(rates, 200, { home: 'H', away: 'A' });
  const m = book.upsert(
    'm7',
    { marketId: 7, stat: 'cards', scope: 'away', threshold: 1 },
    'resolvedYes',
    8,
  );
  assert.equal(book.view(m).yesPrice, 1);
  assert.equal(book.view(m).label, 'A cards >= 1');
});

test('clock ticks decay YES prices between events without a new seq', () => {
  const book = new Book(rates, 200, { home: 'H', away: 'A' });
  const m = book.upsert(
    'm1',
    { marketId: 1, stat: 'goals', scope: 'total', threshold: 3 },
    'open',
    0,
  );
  book.sync(snap({ minute: 10 }));
  const before = book.view(m).yesPrice;
  assert.equal(book.tick(5), false, 'ticks behind the chain minute do not re-price');
  assert.equal(book.tick(40), true);
  assert.ok(book.view(m).yesPrice < before, 'fewer minutes left -> less likely');
  assert.equal(book.snapshot().minute, 40);
  // A refresh with the same on-chain state keeps the clock minute.
  book.sync(snap({ minute: 10 }));
  assert.equal(book.snapshot().minute, 40);
  assert.equal(book.tick(40), false);
});

test('ticks before kickoff only move the clock', () => {
  const book = new Book(rates, 200, { home: 'H', away: 'A' });
  book.upsert('m1', { marketId: 1, stat: 'goals', scope: 'total', threshold: 3 }, 'open', 0);
  book.sync(snap({ status: 'scheduled' }));
  assert.equal(book.tick(1), false);
});
