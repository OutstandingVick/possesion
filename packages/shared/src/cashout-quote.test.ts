import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cashoutQuoteLen, encodeCashoutQuote } from './cashout-quote.js';

const fill = (b: number) => new Uint8Array(32).fill(b);
const hex = (u: Uint8Array) => Buffer.from(u).toString('hex');

// Shared fixture: keep in sync with programs/possession/src/state/cashout_quote.rs.
test('encodeCashoutQuote matches the Rust fixture byte for byte', () => {
  const bytes = encodeCashoutQuote({
    owner: fill(2),
    squad: fill(3),
    legs: [
      { legIndex: 0, market: fill(1), shares: 1_500_000n, usdcAmount: 750_000n },
      { legIndex: 2, market: fill(4), shares: 2_000_000n, usdcAmount: 1_000_000n },
    ],
    totalUsdc: 1_750_000n,
    matchLastSeq: 3,
    expiresAt: 1_700_000_000n,
    nonce: 7n,
  });
  const expected = [
    '02'.repeat(32),
    '03'.repeat(32),
    '02000000',
    '00',
    '01'.repeat(32),
    '60e3160000000000',
    'b0710b0000000000',
    '02',
    '04'.repeat(32),
    '80841e0000000000',
    '40420f0000000000',
    'f0b31a0000000000',
    '03000000',
    '00f1536500000000',
    '0700000000000000',
  ].join('');
  assert.equal(hex(bytes), expected);
  assert.equal(bytes.length, cashoutQuoteLen(2));
});

test('encodeCashoutQuote rejects 0 or 6 picks and bad leg indexes', () => {
  const base = {
    owner: fill(1),
    squad: fill(2),
    totalUsdc: 1n,
    matchLastSeq: 0,
    expiresAt: 0n,
    nonce: 0n,
  };
  const leg = { legIndex: 0, market: fill(3), shares: 1n, usdcAmount: 1n };
  assert.throws(() => encodeCashoutQuote({ ...base, legs: [] }), /1-5 picks/);
  assert.throws(() => encodeCashoutQuote({ ...base, legs: Array(6).fill(leg) }), /1-5 picks/);
  assert.throws(() => encodeCashoutQuote({ ...base, legs: [{ ...leg, legIndex: 256 }] }), /u8/);
});
