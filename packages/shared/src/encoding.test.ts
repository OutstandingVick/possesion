import { createHash } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeEventMessage, matchIdHash } from './encoding.js';

const hex = (b: Uint8Array) => Buffer.from(b).toString('hex');

// Same fixture as `event_message_bytes_match_fixture` in programs/possession/src/state/event.rs.
const RUST_FIXTURE =
  '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f02010000420201';

test('encodeEventMessage matches the Rust Borsh encoding byte for byte', () => {
  const matchId = Uint8Array.from({ length: 32 }, (_, i) => i);
  const bytes = encodeEventMessage({ matchId, seq: 258, minute: 66, type: 'goal', team: 'away' });
  assert.equal(bytes.length, 39);
  assert.equal(hex(bytes), RUST_FIXTURE);
});

test('matchIdHash is sha256 of the UTF-8 id', () => {
  const id = 'LIV-MUN-2026-11-22';
  assert.equal(hex(matchIdHash(id)), createHash('sha256').update(id, 'utf8').digest('hex'));
});

test('encodeEventMessage rejects out-of-range fields', () => {
  const matchId = new Uint8Array(32);
  assert.throws(() =>
    encodeEventMessage({ matchId, seq: -1, minute: 1, type: 'goal', team: 'home' }),
  );
  assert.throws(() =>
    encodeEventMessage({ matchId, seq: 1, minute: 256, type: 'goal', team: 'home' }),
  );
  assert.throws(() =>
    encodeEventMessage({
      matchId: new Uint8Array(31),
      seq: 1,
      minute: 1,
      type: 'goal',
      team: 'home',
    }),
  );
});
