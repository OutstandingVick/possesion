import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeQuote, fromUnits, toUnits } from './quote.js';

// Same fixture as `quote_bytes_match_fixture` in programs/possession/src/state/quote.rs.
const RUST_FIXTURE =
  '01'.repeat(32) +
  '02'.repeat(32) +
  '0100' +
  '60e3160000000000' +
  'b0710b0000000000' +
  '03000000' +
  '00f1536500000000' +
  '0700000000000000';

test('encodeQuote matches the Rust Borsh encoding byte for byte', () => {
  const bytes = encodeQuote({
    market: new Uint8Array(32).fill(1),
    owner: new Uint8Array(32).fill(2),
    side: 'no',
    action: 'buy',
    shares: 1_500_000n,
    usdcAmount: 750_000n,
    matchLastSeq: 3,
    expiresAt: 1_700_000_000n,
    nonce: 7n,
  });
  assert.equal(bytes.length, 102);
  assert.equal(Buffer.from(bytes).toString('hex'), RUST_FIXTURE);
});

test('encodeQuote encodes negative expiresAt as two-complement i64', () => {
  const bytes = encodeQuote({
    market: new Uint8Array(32),
    owner: new Uint8Array(32),
    side: 'yes',
    action: 'sell',
    shares: 1n,
    usdcAmount: 0n,
    matchLastSeq: 0,
    expiresAt: -1n,
    nonce: 1n,
  });
  assert.equal(Buffer.from(bytes.slice(86, 94)).toString('hex'), 'ffffffffffffffff');
});

test('encodeQuote rejects out-of-range values', () => {
  const base = {
    market: new Uint8Array(32),
    owner: new Uint8Array(32),
    side: 'yes' as const,
    action: 'buy' as const,
    shares: 1n,
    usdcAmount: 1n,
    matchLastSeq: 0,
    expiresAt: 0n,
    nonce: 1n,
  };
  assert.throws(() => encodeQuote({ ...base, shares: -1n }));
  assert.throws(() => encodeQuote({ ...base, nonce: 1n << 64n }));
  assert.throws(() => encodeQuote({ ...base, market: new Uint8Array(31) }));
});

test('unit helpers round-trip 6 decimals', () => {
  assert.equal(toUnits(20), 20_000_000n);
  assert.equal(fromUnits(1_234_567n), 1.234567);
});
