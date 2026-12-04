/** SquadQuote: one off-chain signature covering every leg of a squad buy (verified by buy_squad). */
import { SIDE_CODE, type Side } from './quote.js';

export const MAX_SQUAD_LEGS = 5;
export const SQUAD_QUOTE_HEADER_LEN = 100;
export const SQUAD_QUOTE_LEG_LEN = 49;

export interface SquadQuoteLeg {
  market: Uint8Array; // 32-byte pubkey
  side: Side;
  shares: bigint; // 6 dp
  usdcAmount: bigint; // 6 dp
}

export interface SquadQuoteFields {
  owner: Uint8Array;
  matchState: Uint8Array;
  squadId: number;
  legs: SquadQuoteLeg[];
  totalUsdc: bigint;
  matchLastSeq: number;
  expiresAt: bigint;
  nonce: bigint;
}

const U64_MAX = (1n << 64n) - 1n;

export const squadQuoteLen = (legs: number) => SQUAD_QUOTE_HEADER_LEN + SQUAD_QUOTE_LEG_LEN * legs;

/**
 * Borsh of {owner, match_state, squad_id u32, legs Vec<{market, side u8, shares u64, usdc_amount u64}>,
 * total_usdc u64, match_last_seq u32, expires_at i64, nonce u64}.
 * Byte-for-byte identical to `SquadQuote::to_bytes` in the program.
 */
export function encodeSquadQuote(q: SquadQuoteFields): Uint8Array {
  if (q.owner.length !== 32 || q.matchState.length !== 32)
    throw new Error('owner/matchState must be 32 bytes');
  if (q.legs.length < 1 || q.legs.length > MAX_SQUAD_LEGS)
    throw new Error('a squad needs 1-5 legs');
  const u32 = (name: string, v: number) => {
    if (!Number.isInteger(v) || v < 0 || v > 0xffffffff)
      throw new Error(`${name} out of u32 range`);
  };
  const u64 = (name: string, v: bigint) => {
    if (v < 0n || v > U64_MAX) throw new Error(`${name} out of u64 range`);
  };
  u32('squadId', q.squadId);
  u32('matchLastSeq', q.matchLastSeq);
  u64('totalUsdc', q.totalUsdc);
  u64('nonce', q.nonce);

  const out = new Uint8Array(squadQuoteLen(q.legs.length));
  const view = new DataView(out.buffer);
  out.set(q.owner, 0);
  out.set(q.matchState, 32);
  view.setUint32(64, q.squadId, true);
  view.setUint32(68, q.legs.length, true);
  let o = 72;
  for (const leg of q.legs) {
    if (leg.market.length !== 32) throw new Error('leg market must be 32 bytes');
    u64('leg.shares', leg.shares);
    u64('leg.usdcAmount', leg.usdcAmount);
    out.set(leg.market, o);
    out[o + 32] = SIDE_CODE[leg.side];
    view.setBigUint64(o + 33, leg.shares, true);
    view.setBigUint64(o + 41, leg.usdcAmount, true);
    o += SQUAD_QUOTE_LEG_LEN;
  }
  view.setBigUint64(o, q.totalUsdc, true);
  view.setUint32(o + 8, q.matchLastSeq, true);
  view.setBigInt64(o + 12, q.expiresAt, true);
  view.setBigUint64(o + 20, q.nonce, true);
  return out;
}
