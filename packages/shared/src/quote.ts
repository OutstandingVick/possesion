/** Off-chain LMSR quote, signed by the house quote signer and verified on-chain by buy/sell. */
export type Side = 'yes' | 'no';
export type TradeAction = 'buy' | 'sell';

export const SIDE_CODE: Record<Side, number> = { yes: 0, no: 1 };
export const ACTION_CODE: Record<TradeAction, number> = { buy: 0, sell: 1 };

export const QUOTE_LEN = 102;
/** pUSDC and shares both use 6 decimals; 1 share pays 1 pUSDC. */
export const UNITS = 1_000_000;

export interface QuoteFields {
  market: Uint8Array; // 32-byte pubkey
  owner: Uint8Array; // 32-byte pubkey
  side: Side;
  action: TradeAction;
  shares: bigint; // 6 dp
  usdcAmount: bigint; // 6 dp
  matchLastSeq: number;
  expiresAt: bigint; // unix seconds
  nonce: bigint;
}

const U64_MAX = (1n << 64n) - 1n;
const I64_MIN = -(1n << 63n);
const I64_MAX = (1n << 63n) - 1n;

/**
 * Borsh of {market, owner, side u8, action u8, shares u64, usdc_amount u64, match_last_seq u32, expires_at i64, nonce u64}.
 * Byte-for-byte identical to `Quote::to_bytes` in the program.
 */
export function encodeQuote(q: QuoteFields): Uint8Array {
  if (q.market.length !== 32 || q.owner.length !== 32)
    throw new Error('market/owner must be 32 bytes');
  for (const [name, v] of [
    ['shares', q.shares],
    ['usdcAmount', q.usdcAmount],
    ['nonce', q.nonce],
  ] as const) {
    if (v < 0n || v > U64_MAX) throw new Error(`${name} out of u64 range`);
  }
  if (q.expiresAt < I64_MIN || q.expiresAt > I64_MAX) throw new Error('expiresAt out of i64 range');
  if (!Number.isInteger(q.matchLastSeq) || q.matchLastSeq < 0 || q.matchLastSeq > 0xffffffff) {
    throw new Error('matchLastSeq out of u32 range');
  }
  const out = new Uint8Array(QUOTE_LEN);
  const view = new DataView(out.buffer);
  out.set(q.market, 0);
  out.set(q.owner, 32);
  out[64] = SIDE_CODE[q.side];
  out[65] = ACTION_CODE[q.action];
  view.setBigUint64(66, q.shares, true);
  view.setBigUint64(74, q.usdcAmount, true);
  view.setUint32(82, q.matchLastSeq, true);
  view.setBigInt64(86, q.expiresAt, true);
  view.setBigUint64(94, q.nonce, true);
  return out;
}

export const toUnits = (amount: number): bigint => BigInt(Math.round(amount * UNITS));
export const fromUnits = (units: bigint | number): number => Number(units) / UNITS;
