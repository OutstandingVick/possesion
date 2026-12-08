/** Badges earned by a finished squad (computed off-chain). */
export interface BadgeLeg {
  status: 'open' | 'won' | 'lost' | 'sold';
  costUsdc: number;
  shares: number;
  /** Proceeds if sold. */
  soldUsdc?: number;
}

export interface Badge {
  id: 'hat-trick' | 'clean-sheet' | 'super-sub' | 'giant-killer' | 'walked-away';
  name: string;
  emoji: string;
  why: string;
}

export function badgesFor(legs: BadgeLeg[], opts: { cashedOut?: boolean } = {}): Badge[] {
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
  // Cashed out the whole slip (every pick ended sold) for more than it cost.
  const proceeds = legs.reduce((s, l) => s + (l.soldUsdc ?? 0), 0);
  const cost = legs.reduce((s, l) => s + l.costUsdc, 0);
  if (
    opts.cashedOut &&
    legs.length > 0 &&
    legs.every((l) => l.status === 'sold') &&
    proceeds > cost
  )
    out.push({
      id: 'walked-away',
      name: 'Walked Away',
      emoji: '🚶',
      why: `cashed out the whole slip up $${(proceeds - cost).toFixed(2)}`,
    });
  return out;
}

/** Game-style progress for the result screen. */
export interface Progress {
  xp: number;
  level: number;
  /** 0..1 progress to the next level. */
  toNext: number;
  /** Longest run of winning legs, in pick order. */
  streak: number;
}

const XP_PER_LEVEL = 250;

export function progressFor(legs: BadgeLeg[], pnlPct: number, badges: number): Progress {
  let streak = 0;
  let run = 0;
  for (const l of legs) {
    run = l.status === 'won' ? run + 1 : 0;
    streak = Math.max(streak, run);
  }
  const won = legs.filter((l) => l.status === 'won').length;
  const sold = legs.filter((l) => l.status === 'sold').length;
  // Playing always earns something; wins, smart sells, badges and profit earn more.
  const xp = Math.round(
    50 + legs.length * 20 + won * 60 + sold * 25 + badges * 80 + Math.max(0, pnlPct) * 2,
  );
  return {
    xp,
    level: Math.floor(xp / XP_PER_LEVEL) + 1,
    toNext: (xp % XP_PER_LEVEL) / XP_PER_LEVEL,
    streak,
  };
}
