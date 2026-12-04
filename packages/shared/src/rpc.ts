/** RPC with retry/backoff and a fallback endpoint (RPC_URL -> RPC_FALLBACK_URL). Node + browser. */
import { Connection, type Commitment } from '@solana/web3.js';

export const PUBLIC_DEVNET = 'https://api.devnet.solana.com';

export interface ResilientOptions {
  primary: string;
  fallback?: string;
  commitment?: Commitment;
  /** Attempts per endpoint. */
  attempts?: number;
  timeoutMs?: number;
  log?: (msg: string) => void;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const retryable = (status: number) => status === 429 || status >= 500;

/**
 * A fetch for web3.js Connection: retries the primary with exponential backoff on network errors,
 * timeouts, 429 and 5xx, then tries the fallback the same way.
 */
export function resilientFetch(opts: ResilientOptions): typeof fetch {
  const endpoints = [opts.primary, opts.fallback].filter(
    (u, i, a): u is string => !!u && a.indexOf(u) === i,
  );
  const attempts = opts.attempts ?? 4;
  const timeoutMs = opts.timeoutMs ?? 12_000;
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    let lastErr: unknown;
    for (const base of endpoints) {
      // web3.js always posts to the endpoint it was built with; swap the origin for the fallback.
      const target = base === opts.primary ? url : url.replace(opts.primary, base);
      for (let i = 0; i < attempts; i++) {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), timeoutMs);
        try {
          const res = await fetch(target, { ...init, signal: ctl.signal });
          if (!retryable(res.status)) return res;
          lastErr = new Error(`RPC ${res.status}`);
          // Rate limited: honour Retry-After, else back off harder than for a 5xx.
          if (res.status === 429) {
            const after = Number(res.headers.get('retry-after'));
            await sleep(
              Number.isFinite(after) && after > 0 ? Math.min(after, 10) * 1000 : 750 * 2 ** i,
            );
          }
        } catch (err) {
          lastErr = err;
        } finally {
          clearTimeout(timer);
        }
        await sleep(250 * 2 ** i);
      }
      if (endpoints.length > 1 && base === opts.primary)
        opts.log?.(`rpc: primary failing (${String(lastErr)}), using fallback`);
    }
    throw lastErr;
  }) as typeof fetch;
}

export function resilientConnection(opts: ResilientOptions): Connection {
  return new Connection(opts.primary, {
    commitment: opts.commitment ?? 'confirmed',
    fetch: resilientFetch(opts),
  });
}

/** From env: RPC_URL (e.g. OrbitFlare) with RPC_FALLBACK_URL (default public devnet). */
export function envConnection(log?: (m: string) => void): Connection {
  return resilientConnection({
    primary: process.env.RPC_URL || PUBLIC_DEVNET,
    fallback: process.env.RPC_FALLBACK_URL || PUBLIC_DEVNET,
    log,
  });
}
