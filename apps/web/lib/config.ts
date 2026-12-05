/**
 * Friends on the same Wi-Fi open the app at http://<laptop-ip>:3000. A bot URL that points at
 * localhost would mean *their* phone, so swap in the host the page was loaded from.
 */
export function localToPageHost(url: string, pageHost?: string): string {
  if (!pageHost || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(pageHost)) return url;
  return url.replace(/\/\/(localhost|127\.0\.0\.1)(?=[:/]|$)/, `//${pageHost}`);
}

const pageHost = typeof window === 'undefined' ? undefined : window.location.hostname;

/** Public runtime config (NEXT_PUBLIC_* are inlined at build time). */
export const config = {
  houseBotUrl: localToPageHost(
    process.env.NEXT_PUBLIC_HOUSE_BOT_URL ?? 'http://127.0.0.1:8788',
    pageHost,
  ),
  houseWsUrl: localToPageHost(
    process.env.NEXT_PUBLIC_HOUSE_WS_URL ?? 'ws://127.0.0.1:8789',
    pageHost,
  ),
  rpcUrl: process.env.NEXT_PUBLIC_RPC_URL ?? 'https://api.devnet.solana.com',
  /** Fixed demo display rate: ₦ per $1. */
  ngnPerUsd: Number(process.env.NEXT_PUBLIC_NGN_PER_USD ?? 1600),
  cluster: 'devnet' as const,
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000',
};

export const explorerTx = (sig: string) =>
  `https://explorer.solana.com/tx/${sig}?cluster=${config.cluster}`;
export const explorerAddress = (addr: string) =>
  `https://explorer.solana.com/address/${addr}?cluster=${config.cluster}`;
