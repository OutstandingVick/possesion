import type { EventType } from './types.js';

export type Stat = 'goals' | 'cards' | 'corners' | 'shotsOnTarget';
export type Scope = 'total' | 'home' | 'away';
export type MarketStatusName = 'open' | 'resolvedYes' | 'resolvedNo';

/** "<scope> <stat> >= threshold" for a match. */
export interface MarketDef {
  marketId: number;
  stat: Stat;
  scope: Scope;
  threshold: number;
  /** Max worst-case house loss in pUSDC. */
  maxLiability: number;
  label: string;
}

export const STAT_FOR_EVENT: Record<EventType, Stat> = {
  goal: 'goals',
  card: 'cards',
  corner: 'corners',
  shot_on_target: 'shotsOnTarget',
};

export interface CountsByTeam {
  goals: number;
  cards: number;
  corners: number;
  shotsOnTarget: number;
}

export function countFor(home: CountsByTeam, away: CountsByTeam, stat: Stat, scope: Scope): number {
  if (scope === 'home') return home[stat];
  if (scope === 'away') return away[stat];
  return home[stat] + away[stat];
}

export function describeMarket(
  def: Pick<MarketDef, 'stat' | 'scope' | 'threshold'>,
  home = 'Home',
  away = 'Away',
): string {
  const who = def.scope === 'total' ? 'Total' : def.scope === 'home' ? home : away;
  const stat = {
    goals: 'goals',
    cards: 'cards',
    corners: 'corners',
    shotsOnTarget: 'shots on target',
  }[def.stat];
  return `${who} ${stat} >= ${def.threshold}`;
}
