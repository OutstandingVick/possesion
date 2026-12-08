// Message and quote sizes come straight from the shared encoders (byte-for-byte with Rust).
import type { Keypair } from '@solana/web3.js';
import {
  cashoutQuoteLen,
  encodeEventMessage,
  matchIdHash,
  MAX_SQUAD_LEGS,
  squadQuoteLen,
} from '@possession/shared';
import { ed25519VerifyIx, onchainMatchId, signEvent } from '@possession/shared/client';

export function sizes() {
  return {
    event: encodeEventMessage({
      matchId: matchIdHash('LIV-MUN-2026-11-22'),
      seq: 2,
      minute: 10,
      type: 'goal',
      team: 'home',
    }).length, // 39
    squadQuote5: squadQuoteLen(MAX_SQUAD_LEGS), // 100 + 49 * 5 = 345
    cashoutQuote5: cashoutQuoteLen(MAX_SQUAD_LEGS), // 96 + 49 * 5 = 341
  };
}

/** What the oracle puts in front of ingest_event: an Ed25519 precompile instruction. */
export function oracleVerifyIx(oracle: Keypair) {
  const matchId = onchainMatchId('LIV-MUN-2026-11-22', 'demo-mxeuiojh');
  const signed = signEvent(oracle, matchId, { seq: 1, minute: 8, type: 'card', team: 'away' });
  return ed25519VerifyIx(signed);
}
