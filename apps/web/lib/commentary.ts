/** Ticker lines: what happened, and what it did to your squad. */
import { TEAMS } from './markets';

export interface OracleEvent {
  seq: number;
  minute: number;
  type: string;
  team: string;
  player?: string;
  detail?: string;
}

const surname = (p?: string) => (p ? p.split(' ').slice(-1)[0] : undefined);

export function eventLine(e: OracleEvent): { emoji: string; text: string } {
  const team = e.team === 'home' ? TEAMS.home : TEAMS.away;
  const who = surname(e.player);
  switch (e.type) {
    case 'goal':
      return {
        emoji: '⚽',
        text: `${e.minute}' GOAL! ${who ? `${who} scores for ${team.nick}` : `${team.nick} score`}`,
      };
    case 'card':
      return e.detail === 'red'
        ? { emoji: '🟥', text: `${e.minute}' ${who ?? team.nick} sent off` }
        : { emoji: '🟨', text: `${e.minute}' ${who ?? team.nick} booked` };
    case 'corner':
      return { emoji: '🚩', text: `${e.minute}' Corner to ${team.nick}` };
    default:
      return { emoji: '🎯', text: `${e.minute}' ${team.nick} test the keeper` };
  }
}

export interface LegMove {
  title: string;
  before: number;
  after: number;
  status: 'open' | 'won' | 'lost' | 'sold';
}

/** "your 'United to score' just took a hit" for the leg that moved most. */
export function impactLine(moves: LegMove[]): string | undefined {
  const live = moves.filter((m) => m.status !== 'sold');
  if (!live.length) return undefined;
  const top = live.reduce((a, b) =>
    Math.abs(b.after - b.before) > Math.abs(a.after - a.before) ? b : a,
  );
  const d = top.after - top.before;
  if (top.status === 'won') return `your '${top.title}' is in the bag ✅`;
  if (top.status === 'lost') return `your '${top.title}' is gone ❌`;
  if (Math.abs(d) < 0.01) return undefined;
  if (d > 0) return `your '${top.title}' just got a boost`;
  return `your '${top.title}' just took a hit`;
}
