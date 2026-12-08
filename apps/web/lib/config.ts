/**
 * Friends on the same Wi-Fi open the app at http://<laptop-ip>:3000. A bot URL that points at
 * localhost would mean *their* phone, so swap in the host the page was loaded from.
 */
export function localToPageHost(url: string, pageHost?: string): string {
  if (!pageHost || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(pageHost)) return url;
  return url.replace(/\/\/(localhost|127\.0\.0\.1)(?=[:/]|$)/, `//${pageHost}`);
}

const pageHost = typeof window === 'undefined' ? undefined : window.location.hostname;
const dev = process.env.NODE_ENV !== 'production';

/**
 * Localhost fallbacks are for `pnpm dev` only. A production build without the backend env vars
 * would silently dial the page's own host (and never connect), so it reports "not configured".
 */
const botEnv = process.env.NEXT_PUBLIC_HOUSE_BOT_URL || (dev ? 'http://127.0.0.1:8788' : '');
const wsEnv = process.env.NEXT_PUBLIC_HOUSE_WS_URL || (dev ? 'ws://127.0.0.1:8789' : '');
export const backendConfigured = Boolean(botEnv && wsEnv);

/** Public runtime config (NEXT_PUBLIC_* are inlined at build time). */
export const config = {
  houseBotUrl: localToPageHost(botEnv, pageHost),
  houseWsUrl: localToPageHost(wsEnv, pageHost),
  rpcUrl: process.env.NEXT_PUBLIC_RPC_URL ?? 'https://api.devnet.solana.com',
  /** Fixed demo display rate: ₦ per $1. */
  ngnPerUsd: Number(process.env.NEXT_PUBLIC_NGN_PER_USD ?? 1600),
  cluster: 'devnet' as const,
  siteUrl:
    process.env.NEXT_PUBLIC_SITE_URL ||
    (dev ? 'http://localhost:3000' : 'https://possessionmarkets.vercel.app'),
};

export const explorerTx = (sig: string) =>
  `https://explorer.solana.com/tx/${sig}?cluster=${config.cluster}`;
export const explorerAddress = (addr: string) =>
  `https://explorer.solana.com/address/${addr}?cluster=${config.cluster}`;
