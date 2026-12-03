export type EventType = 'card' | 'corner' | 'goal' | 'shot_on_target';
export type Team = 'home' | 'away';

/** A single signed match micro-moment pushed by the oracle. */
export interface MatchEvent {
  matchId: string;
  seq: number;
  minute: number;
  type: EventType;
  team: Team;
  /** Extra detail, e.g. card colour ("yellow" | "red"). */
  detail?: string;
  player?: string;
}

/** Definition of one LMSR micro-market (e.g. "home corner before 30'"). */
export interface MarketSpec {
  marketId: string;
  matchId: string;
  eventType: EventType;
  team: Team | 'any';
  /** Market resolves YES if the event happens in [windowStart, windowEnd) minutes. */
  windowStart: number;
  windowEnd: number;
  /** LMSR liquidity parameter. */
  liquidityB: number;
}

/** House-bot price quote for a market. */
export interface Quote {
  marketId: string;
  yesPrice: number;
  noPrice: number;
  fairValue: number;
  timestamp: number;
}

/** One micro-position inside a user's squad (portfolio). */
export interface SquadPosition {
  squadId: string;
  marketId: string;
  side: 'yes' | 'no';
  shares: number;
  costBasis: number;
}
