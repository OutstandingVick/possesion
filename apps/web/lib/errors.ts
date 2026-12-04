/** Friendly error text for toasts. */
export function errorText(err: unknown): string {
  const msg = String((err as Error)?.message ?? err);
  if (/User rejected|rejected the request/i.test(msg)) return 'You cancelled in your wallet';
  if (/insufficient|0x1\b/i.test(msg)) return 'Not enough balance';
  if (/StaleQuote|0x17/i.test(msg)) return 'Price moved, try again';
  return msg.length > 90 ? `${msg.slice(0, 90)}…` : msg;
}
