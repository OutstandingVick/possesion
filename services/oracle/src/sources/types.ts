import type { MatchEvent } from '@possession/shared';

export type StatusChange = 'live' | 'fullTime';

/** One step of a match timeline: a status change or an event, in order. */
export type SourceItem =
  { kind: 'status'; status: StatusChange; minute: number } | { kind: 'event'; event: MatchEvent };

export interface MatchInfo {
  matchId: string;
  home: string;
  away: string;
}

/**
 * Anything that produces a match timeline. ReplaySource plays a JSON file;
 * a LiveApiSource can implement the same interface for real feeds.
 */
export interface EventSource {
  readonly info: MatchInfo;
  /** Yields items in order, waiting until each one "happens". */
  items(signal?: AbortSignal): AsyncIterable<SourceItem>;
}
