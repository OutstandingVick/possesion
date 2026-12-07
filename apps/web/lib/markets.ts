/** Human copy for micro-moment markets ("3+ goals in the match") and jersey labels. */
export type Stat = 'goals' | 'cards' | 'corners' | 'shotsOnTarget';
export type Scope = 'total' | 'home' | 'away';
export type Side = 'yes' | 'no';
export type MarketStatus = 'open' | 'resolvedYes' | 'resolvedNo';

export interface Market {
  market: string;
  marketId: number;
  label: string;
  stat: Stat;
  scope: Scope;
  threshold: number;
  status: MarketStatus;
  resolvedMinute: number | null;
  count: number;
  fairValue: number;
  yesPrice: number;
  noPrice: number;
}

export const TEAMS = {
  // Crest images served by football-data.org (team ids 64 and 66).
  home: { name: 'Liverpool', short: 'LIV', nick: 'Liverpool', crest: 'https://crests.football-data.org/64.svg' },
  away: { name: 'Manchester United', short: 'MUN', nick: 'United', crest: 'https://crests.football-data.org/66.svg' },
};

const EMOJI: Record<Stat, string> = {
  goals: '⚽',
  cards: '🟨',
  corners: '🚩',
  shotsOnTarget: '🎯',
};
const NOUN: Record<Stat, [string, string]> = {
  goals: ['goal', 'goals'],
  cards: ['card', 'cards'],
  corners: ['corner', 'corners'],
  shotsOnTarget: ['shot on target', 'shots on target'],
};

export interface MarketCopy {
  title: string;
  jersey: string;
  emoji: string;
}

export function marketCopy(m: Pick<Market, 'stat' | 'scope' | 'threshold'>): MarketCopy {
  const emoji = EMOJI[m.stat];
  const [one, many] = NOUN[m.stat];
  const team = m.scope === 'home' ? TEAMS.home : m.scope === 'away' ? TEAMS.away : null;
  let title: string;
  if (!team) title = `${m.threshold}+ ${m.threshold === 1 ? one : many} in the match`;
  else if (m.stat === 'goals' && m.threshold === 1) title = `${team.nick} to score`;
  else if (m.stat === 'goals') title = `${team.nick} score ${m.threshold}+`;
  else if (m.stat === 'cards' && m.threshold === 1) title = `${team.nick} get a card`;
  else title = `${team.nick}: ${m.threshold}+ ${many}`;
  const short = { goals: 'G', cards: 'C', corners: 'CR', shotsOnTarget: 'SOT' }[m.stat];
  const jersey = team
    ? m.threshold === 1
      ? `${team.short} ${emoji}`
      : `${team.short} ${m.threshold}+${short}`
    : `${m.threshold}+ ${short}`;
  return { title, jersey, emoji };
}

/** Price of the side you hold. */
export const sidePrice = (m: Pick<Market, 'yesPrice' | 'noPrice'>, side: Side) =>
  side === 'yes' ? m.yesPrice : m.noPrice;
