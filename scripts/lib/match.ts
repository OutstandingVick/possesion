import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs, type ParseArgsConfig } from 'node:util';
import type { Keypair, PublicKey } from '@solana/web3.js';
import { describeMarket, type MarketDef } from '@possession/shared';
import {
  getProgram as getSharedProgram,
  marketPda,
  matchStatePda,
  onchainMatchId,
} from '@possession/shared/client';
import { loadReplay } from '@possession/shared/replay';
import { ROOT, connection } from './common.js';

export interface MatchRef {
  name: string;
  matchId: string;
  runId?: string;
  home: string;
  away: string;
  idBytes: Uint8Array;
  label: string;
}

export function matchRef(name: string, runId?: string): MatchRef {
  const path = resolve(ROOT, 'data/replays', `${name}.json`);
  const replay = existsSync(path) ? loadReplay(path) : undefined;
  const matchId = replay?.matchId ?? name;
  return {
    name,
    matchId,
    runId,
    home: replay?.home ?? 'Home',
    away: replay?.away ?? 'Away',
    idBytes: onchainMatchId(matchId, runId),
    label: runId ? `${matchId}#${runId}` : matchId,
  };
}

export function program(payer: Keypair) {
  return getSharedProgram(connection(), payer);
}

export function matchPdas(programId: PublicKey, ref: MatchRef) {
  const matchState = matchStatePda(programId, ref.idBytes);
  return { matchState, market: (id: number) => marketPda(programId, matchState, id) };
}

/** Phase 2 market set for LIV-MUN (home = Liverpool, away = Manchester United). */
export const LIV_MUN_MARKETS: Omit<MarketDef, 'label'>[] = [
  { marketId: 1, stat: 'goals', scope: 'total', threshold: 3, maxLiability: 2_000 },
  { marketId: 2, stat: 'goals', scope: 'home', threshold: 2, maxLiability: 2_000 },
  { marketId: 3, stat: 'goals', scope: 'away', threshold: 1, maxLiability: 2_000 },
  { marketId: 4, stat: 'goals', scope: 'total', threshold: 5, maxLiability: 2_000 },
  { marketId: 5, stat: 'cards', scope: 'total', threshold: 5, maxLiability: 2_000 },
  { marketId: 6, stat: 'cards', scope: 'total', threshold: 3, maxLiability: 2_000 },
  { marketId: 7, stat: 'cards', scope: 'away', threshold: 1, maxLiability: 2_000 },
];

export const marketLabel = (def: Omit<MarketDef, 'label'>, ref: MatchRef) =>
  describeMarket(def, ref.home, ref.away);

/** --match <name> [--run <id>] plus extra options. */
export function parseMatchArgs<T extends NonNullable<ParseArgsConfig['options']>>(
  extra: T,
  usage: string,
) {
  const { values } = parseArgs({
    args: process.argv.slice(2).filter((a) => a !== '--'),
    options: {
      match: { type: 'string', default: 'liv-mun-2026-11-22' },
      run: { type: 'string' },
      ...extra,
    },
  });
  const v = values as Record<string, string | boolean | undefined>;
  if (!v.match) {
    console.log(usage);
    process.exit(1);
  }
  return { ref: matchRef(String(v.match), v.run as string | undefined), values: v };
}
