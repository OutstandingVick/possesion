/** House bot HTTP client. */
import { config } from './config';
import type { Market, Side } from './markets';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** GETs retry with backoff on network errors / 502-504 (cold starts, slow RPC); POSTs never retry. */
async function call<T>(path: string, body?: unknown): Promise<T> {
  const get = body === undefined;
  const tries = get ? 3 : 1;
  let res: Response | undefined;
  for (let i = 0; i < tries; i++) {
    if (i) await sleep(400 * 2 ** (i - 1));
    try {
      res = await fetch(`${config.houseBotUrl}${path}`, {
        method: get ? 'GET' : 'POST',
        headers: get ? undefined : { 'content-type': 'application/json' },
        body: get ? undefined : JSON.stringify(body),
        cache: 'no-store',
        // Never hang forever: the faucet waits for a devnet confirmation, so allow it 45s.
        signal: AbortSignal.timeout(get ? 15_000 : 45_000),
      });
      if (get && res.status >= 502 && res.status <= 504 && i < tries - 1) continue;
      break;
    } catch {
      res = undefined;
    }
  }
  if (!res) throw new ApiError(0, 'Match server unreachable — retrying shortly');
  const json = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new ApiError(res.status, json.error ?? `HTTP ${res.status}`);
  return json;
}

export type Phase = 'idle' | 'preparing' | 'lobby' | 'live' | 'fullTime' | 'error';

export interface FeedEvent {
  seq: number;
  minute: number;
  type: string;
  team: string;
  player?: string;
  detail?: string;
  txSig?: string;
}

export interface DemoMatch {
  runId: string | null;
  phase: Phase;
  speed: number;
  preKickoffSec: number;
  kickoffAt: number | null;
  minute: number;
  step: string;
  error: string | null;
  events: FeedEvent[];
  now: number;
  run: string | null;
  matchState: string;
  fromMinute?: number;
  nextRunAt?: number | null;
  joinCutoff?: number;
  /** Distinct players polling in the last minute. */
  watching?: number;
  /** Squads locked in this run. */
  squads?: number;
}

/** Anonymous per-browser id so the bot can count players (not tied to a wallet). */
function clientId(): string {
  if (typeof window === 'undefined') return '';
  try {
    let id = localStorage.getItem('possession:client');
    if (!id) {
      id = Math.random().toString(36).slice(2, 12);
      localStorage.setItem('possession:client', id);
    }
    return id;
  } catch {
    return '';
  }
}

export interface LegView {
  market: string;
  side: Side;
  shares: number;
  price: number;
  value: number;
  cashOut: number;
  costUsdc: number;
  status: 'open' | 'won' | 'lost' | 'sold';
}

export interface SquadView {
  squad: string;
  owner: string;
  squadId: number;
  status: 'active' | 'settled';
  totalStake: number;
  payout: number | null;
  minute: number;
  seq: number;
  markValue: number;
  cashOutValue: number;
  /** What "Cash out slip" pays right now (open picks only). */
  cashOutNow?: number;
  /** Open picks a cash out would sell. */
  cashOutLegs?: number;
  pnlPct: number;
  legs: LegView[];
}

export interface TxResponse {
  tx: string;
  txBytes: number;
  blockhash: string;
  lastValidBlockHeight: number;
}

export interface BuyResponse extends TxResponse {
  squad: string;
  squadId: number;
  totalUsdc: number;
  legs: {
    market: string;
    marketId: number;
    side: Side;
    shares: number;
    usdc: number;
    avg: number;
  }[];
}

export interface CashoutLeg {
  leg: number;
  market: string;
  marketId: number | null;
  side: Side;
  shares: number;
  usdc: number;
  avg: number;
}

export interface CashoutResponse extends TxResponse {
  squad: string;
  totalUsdc: number;
  matchLastSeq: number;
  /** Unix seconds. */
  expiresAt: number;
  legs: CashoutLeg[];
}

export interface LeaderRow {
  rank: number;
  squad: string;
  owner: string;
  status: string;
  totalStake: number;
  value: number;
  pnlPct: number;
}

export const api = {
  demoMatch: () => call<DemoMatch>(`/demo/match?client=${clientId()}`),
  startDemoMatch: (force = false, fromMinute = 0) =>
    call<DemoMatch>('/demo/match', { force, fromMinute }),
  fund: (owner: string) =>
    call<{ signature: string | null; alreadyFunded: boolean }>('/demo/fund', { owner }),
  markets: () =>
    call<{ run: string | null; minute: number; status: string; markets: Market[] }>('/markets'),
  squads: (owner: string) => call<{ squads: SquadView[] }>(`/squads?owner=${owner}`),
  squad: (pk: string) => call<SquadView>(`/squads/${pk}`),
  leaderboard: () => call<{ run: string | null; squads: LeaderRow[] }>('/leaderboard'),
  buySquad: (owner: string, legs: { market: string; side: Side; usdc: number }[]) =>
    call<BuyResponse>('/tx/buy-squad', { owner, legs }),
  sellLeg: (owner: string, squad: string, leg: number) =>
    call<TxResponse & { usdc: number; shares: number }>('/tx/sell-leg', { owner, squad, leg }),
  claimSquad: (owner: string, squad: string) =>
    call<TxResponse>('/tx/claim-squad', { owner, squad }),
  cashoutSquad: (owner: string, squad: string) =>
    call<CashoutResponse>('/tx/cashout-squad', { owner, squad }),
};
