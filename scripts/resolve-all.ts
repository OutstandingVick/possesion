import { pathToFileURL } from 'node:url';
import { marketStatusName } from '@possession/shared/client';
import { loadKeypair } from './lib/common.js';
import {
  LIV_MUN_MARKETS,
  marketLabel,
  matchPdas,
  parseMatchArgs,
  program,
  type MatchRef,
} from './lib/match.js';

/** Permissionless: resolve every open market that can be resolved now. */
export async function resolveAll(ref: MatchRef, log = console.log): Promise<void> {
  const p = program(loadKeypair('house'));
  const { matchState, market } = matchPdas(p.programId, ref);
  for (const def of LIV_MUN_MARKETS) {
    const pda = market(def.marketId);
    const m = await p.account.market.fetchNullable(pda);
    const label = `#${def.marketId} ${marketLabel(def, ref)}`;
    if (!m) continue;
    if (marketStatusName(m.status) !== 'open') {
      log(`  ${label}: already ${marketStatusName(m.status)} at ${m.resolvedMinute}'`);
      continue;
    }
    try {
      await p.methods.resolveMarket().accountsPartial({ matchState, market: pda }).rpc();
      const after = await p.account.market.fetch(pda);
      log(`  ${label}: ${marketStatusName(after.status)} at ${after.resolvedMinute}'`);
    } catch (err) {
      // The house bot's keeper may have resolved it between our fetch and our tx: re-check first.
      const now = await p.account.market.fetchNullable(pda).catch(() => null);
      if (now && marketStatusName(now.status) !== 'open') {
        log(`  ${label}: resolved by keeper: ${marketStatusName(now.status)} at ${now.resolvedMinute}'`);
        continue;
      }
      log(
        `  ${label}: not resolvable yet (${/NotResolvable/.test(String(err)) ? 'NotResolvable' : String(err).split('\n')[0]})`,
      );
    }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { ref } = parseMatchArgs({}, 'Usage: pnpm resolve:all --match <replay> [--run <id>]');
  resolveAll(ref).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
