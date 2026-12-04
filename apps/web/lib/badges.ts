/** Badges earned by a finished squad (computed off-chain). */
export interface BadgeLeg {
  status: 'open' | 'won' | 'lost' | 'sold';
  costUsdc: number;
  shares: number;
  /** Proceeds if sold. */
  soldUsdc?: number;
}

export interface Badge {
  id: 'hat-trick' | 'clean-sheet' | 'super-sub' | 'giant-killer';
  name: string;
  emoji: string;
  why: string;
}

export function badgesFor(legs: BadgeLeg[]): Badge[] {
  const out: Badge[] = [];
  const won = legs.filter((l) => l.status === 'won');
  if (won.length >= 3)
    out.push({
      id: 'hat-trick',
      name: 'Hat-trick',
      emoji: '🎩',
      why: `${won.length} winning legs`,
    });
  if (legs.length > 0 && legs.every((l) => l.status !== 'lost' && l.status !== 'open'))
    out.push({ id: 'clean-sheet', name: 'Clean Sheet', emoji: '🧤', why: 'no losing legs' });
  if (legs.some((l) => l.status === 'sold' && (l.soldUsdc ?? 0) > l.costUsdc))
    out.push({ id: 'super-sub', name: 'Super Sub', emoji: '🔁', why: 'profitable mid-match sell' });
  if (won.some((l) => l.shares > 0 && l.costUsdc / l.shares < 0.25))
    out.push({
      id: 'giant-killer',
      name: 'Giant Killer',
      emoji: '🗡️',
      why: 'won a leg priced under 25%',
    });
  return out;
}
