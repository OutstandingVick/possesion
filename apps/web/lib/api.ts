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

async function call<T>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${config.houseBotUrl}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(0, 'Match server unreachable');
  }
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
  demoMatch: () => call<DemoMatch>('/demo/match'),
  startDemoMatch: (force = false) => call<DemoMatch>('/demo/match', { force }),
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
};
