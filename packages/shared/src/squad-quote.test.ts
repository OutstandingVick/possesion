import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeSquadQuote, squadQuoteLen } from './squad-quote.js';

const fill = (b: number) => new Uint8Array(32).fill(b);
const hex = (u: Uint8Array) => Buffer.from(u).toString('hex');

// Shared fixture: keep in sync with programs/possession/src/state/squad_quote.rs.
test('encodeSquadQuote matches the Rust fixture byte for byte', () => {
  const bytes = encodeSquadQuote({
    owner: fill(2),
    matchState: fill(3),
    squadId: 9,
    legs: [
      { market: fill(1), side: 'yes', shares: 1_500_000n, usdcAmount: 750_000n },
      { market: fill(4), side: 'no', shares: 2_000_000n, usdcAmount: 1_000_000n },
    ],
    totalUsdc: 1_750_000n,
    matchLastSeq: 3,
    expiresAt: 1_700_000_000n,
    nonce: 7n,
  });
  const expected = [
    '02'.repeat(32),
    '03'.repeat(32),
    '09000000',
    '02000000',
    '01'.repeat(32),
    '00',
    '60e3160000000000',
    'b0710b0000000000',
    '04'.repeat(32),
    '01',
    '80841e0000000000',
    '40420f0000000000',
    'f0b31a0000000000',
    '03000000',
    '00f1536500000000',
    '0700000000000000',
  ].join('');
  assert.equal(hex(bytes), expected);
  assert.equal(bytes.length, squadQuoteLen(2));
});

test('encodeSquadQuote rejects 0 or 6 legs', () => {
  const base = {
    owner: fill(1),
    matchState: fill(2),
    squadId: 1,
    totalUsdc: 1n,
    matchLastSeq: 0,
    expiresAt: 0n,
    nonce: 0n,
  };
  const leg = { market: fill(3), side: 'yes' as const, shares: 1n, usdcAmount: 1n };
  assert.throws(() => encodeSquadQuote({ ...base, legs: [] }), /1-5 legs/);
  assert.throws(() => encodeSquadQuote({ ...base, legs: Array(6).fill(leg) }), /1-5 legs/);
});
