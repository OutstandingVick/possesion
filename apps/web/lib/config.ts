/** Public runtime config (NEXT_PUBLIC_* are inlined at build time). */
export const config = {
  houseBotUrl: process.env.NEXT_PUBLIC_HOUSE_BOT_URL ?? 'http://127.0.0.1:8788',
  houseWsUrl: process.env.NEXT_PUBLIC_HOUSE_WS_URL ?? 'ws://127.0.0.1:8789',
  oracleWsUrl: process.env.NEXT_PUBLIC_ORACLE_WS_URL ?? 'ws://127.0.0.1:8787',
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
