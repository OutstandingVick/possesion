/** Friendly error text for toasts. */
export function errorText(err: unknown): string {
  const msg = String((err as Error)?.message ?? err);
  if (/User rejected|rejected the request/i.test(msg)) return 'You cancelled in your wallet';
  if (/insufficient|0x1\b/i.test(msg)) return 'Not enough balance';
  if (/StaleQuote|0x17/i.test(msg)) return 'Price moved, try again';
  if (/blockhash not found|block height exceeded|timed? ?out|429|Failed to fetch/i.test(msg))
    return 'Solana is slow right now — try again in a moment';
  return msg.length > 90 ? `${msg.slice(0, 90)}…` : msg;
}

/** Faucet failures, in words a stranger understands. */
export function fundErrorText(err: unknown): string {
  const status = (err as { status?: number })?.status;
  const msg = String((err as Error)?.message ?? err);
  if (status === 429 && /out for today/i.test(msg))
    return 'Demo faucet is empty for today — connect a devnet wallet instead';
  if (status === 429) return 'Too many demo wallets from this network — try again later';
  if (status === 503) return 'Treasury is refilling — try again in a minute';
  if (status === 0 || /timed? ?out|aborted|unreachable/i.test(msg))
    return 'Solana is slow right now — tap retry';
  return errorText(err);
}
