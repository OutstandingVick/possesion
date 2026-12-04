import { config } from './config';

export const usd = (n: number, dp = 2) =>
  `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp })}`;

export const ngn = (usdAmount: number) =>
  `₦${Math.round(usdAmount * config.ngnPerUsd).toLocaleString('en-US')}`;

export const pct = (n: number, dp = 1) => `${n >= 0 ? '+' : ''}${n.toFixed(dp)}%`;

/** Implied probability from a 0..1 price. */
export const implied = (p: number) => `${Math.round(p * 100)}%`;

export const shortKey = (k: string) => `${k.slice(0, 4)}…${k.slice(-4)}`;

export const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
