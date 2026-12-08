/** CashoutQuote: one off-chain signature covering every open pick of a slip (verified by cashout_squad). */
import { MAX_SQUAD_LEGS } from './squad-quote.js';

export const CASHOUT_QUOTE_HEADER_LEN = 96;
export const CASHOUT_QUOTE_LEG_LEN = 49;

export interface CashoutQuoteLeg {
  legIndex: number; // u8, index into the slip's legs
  market: Uint8Array; // 32-byte pubkey
  shares: bigint; // 6 dp, the leg's full share count
  usdcAmount: bigint; // 6 dp
}

export interface CashoutQuoteFields {
  owner: Uint8Array;
  squad: Uint8Array;
  legs: CashoutQuoteLeg[];
  totalUsdc: bigint;
  matchLastSeq: number;
  expiresAt: bigint;
  nonce: bigint;
}

const U64_MAX = (1n << 64n) - 1n;

export const cashoutQuoteLen = (legs: number) =>
  CASHOUT_QUOTE_HEADER_LEN + CASHOUT_QUOTE_LEG_LEN * legs;

/**
 * Borsh of {owner, squad, legs Vec<{leg_index u8, market, shares u64, usdc_amount u64}>,
 * total_usdc u64, match_last_seq u32, expires_at i64, nonce u64}.
 * Byte-for-byte identical to `CashoutQuote::to_bytes` in the program.
 */
export function encodeCashoutQuote(q: CashoutQuoteFields): Uint8Array {
  if (q.owner.length !== 32 || q.squad.length !== 32)
    throw new Error('owner/squad must be 32 bytes');
  if (q.legs.length < 1 || q.legs.length > MAX_SQUAD_LEGS)
    throw new Error('a cash out needs 1-5 picks');
  const u64 = (name: string, v: bigint) => {
    if (v < 0n || v > U64_MAX) throw new Error(`${name} out of u64 range`);
  };
  if (!Number.isInteger(q.matchLastSeq) || q.matchLastSeq < 0 || q.matchLastSeq > 0xffffffff)
    throw new Error('matchLastSeq out of u32 range');
  u64('totalUsdc', q.totalUsdc);
  u64('nonce', q.nonce);

  const out = new Uint8Array(cashoutQuoteLen(q.legs.length));
  const view = new DataView(out.buffer);
  out.set(q.owner, 0);
  out.set(q.squad, 32);
  view.setUint32(64, q.legs.length, true);
  let o = 68;
  for (const leg of q.legs) {
    if (!Number.isInteger(leg.legIndex) || leg.legIndex < 0 || leg.legIndex > 0xff)
      throw new Error('legIndex out of u8 range');
    if (leg.market.length !== 32) throw new Error('leg market must be 32 bytes');
    u64('leg.shares', leg.shares);
    u64('leg.usdcAmount', leg.usdcAmount);
    out[o] = leg.legIndex;
    out.set(leg.market, o + 1);
    view.setBigUint64(o + 33, leg.shares, true);
    view.setBigUint64(o + 41, leg.usdcAmount, true);
    o += CASHOUT_QUOTE_LEG_LEN;
  }
  view.setBigUint64(o, q.totalUsdc, true);
  view.setUint32(o + 8, q.matchLastSeq, true);
  view.setBigInt64(o + 12, q.expiresAt, true);
  view.setBigUint64(o + 20, q.nonce, true);
  return out;
}
