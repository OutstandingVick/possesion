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

/** House-bot price snapshot for a market (display only; trades use signed QuoteFields). */
export interface PriceQuote {
  marketId: number;
  yesPrice: number;
  noPrice: number;
  fairValue: number;
  timestamp: number;
}

/** One micro-position inside a user's squad (portfolio). */
export interface SquadPosition {
  squadId: string;
  marketId: number;
  side: 'yes' | 'no';
  shares: number;
  costBasis: number;
}
