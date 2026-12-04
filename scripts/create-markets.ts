import { pathToFileURL } from 'node:url';
import { BN, enumArg } from '@possession/shared/client';
import { toUnits } from '@possession/shared';
import { loadKeypair } from './lib/common.js';
import {
  LIV_MUN_MARKETS,
  marketLabel,
  matchPdas,
  parseMatchArgs,
  program,
  type MatchRef,
} from './lib/match.js';

/** Init the MatchState if needed, then create the phase 2 market set (skipping existing ones). */
export async function createMarkets(ref: MatchRef, log = console.log): Promise<void> {
  const house = loadKeypair('house');
  const p = program(house);
  const { matchState, market } = matchPdas(p.programId, ref);

  if (!(await p.account.matchState.fetchNullable(matchState))) {
    await p.methods
      .initMatch([...ref.idBytes])
      .accountsPartial({ authority: house.publicKey })
      .rpc();
    log(`init_match ${ref.label} -> ${matchState.toBase58()}`);
  }
  for (const def of LIV_MUN_MARKETS) {
    const pda = market(def.marketId);
    const label = marketLabel(def, ref);
    if (await p.account.market.fetchNullable(pda)) {
      log(`  #${def.marketId} ${label}: exists`);
      continue;
    }
    await p.methods
      .createMarket(
        def.marketId,
        enumArg(def.stat),
        enumArg(def.scope),
        def.threshold,
        new BN(toUnits(def.maxLiability).toString()),
      )
      .accountsPartial({ authority: house.publicKey, matchState })
      .rpc();
    log(`  #${def.marketId} ${label}: created ${pda.toBase58()}`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { ref } = parseMatchArgs({}, 'Usage: pnpm markets:create --match <replay> [--run <id>]');
  createMarkets(ref).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
