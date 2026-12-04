// Create (or extend) the Address Lookup Table squad transactions use for a match; saves it to data/alts.json.
import { pathToFileURL } from 'node:url';
import { TOKEN_PROGRAM_ID } from '@solana/spl-token';
import { housePdas, squadLookupAddresses } from '@possession/shared/client';
import { ensureAlt } from './lib/alt.js';
import { storeAlt, storedAlt } from './lib/alts.js';
import { connection, envPubkey, loadKeypair, rpcUrl } from './lib/common.js';
import { LIV_MUN_MARKETS, matchPdas, parseMatchArgs, program, type MatchRef } from './lib/match.js';

export async function createAlt(ref: MatchRef, log = console.log) {
  const house = loadKeypair('house');
  const p = program(house);
  const { houseConfig, vault } = housePdas(p.programId);
  const { matchState, market } = matchPdas(p.programId, ref);
  const addresses = squadLookupAddresses(p.programId, {
    houseConfig,
    vault,
    usdcMint: envPubkey('USDC_MINT'),
    tokenProgram: TOKEN_PROGRAM_ID,
    matchState,
    markets: LIV_MUN_MARKETS.map((d) => market(d.marketId)),
  });
  const res = await ensureAlt(connection(), house, addresses, storedAlt(ref));
  storeAlt(ref, res.address, rpcUrl());
  log(
    `ALT ${res.address.toBase58()} for ${ref.label}: ${res.created ? 'created' : 'reused'}, ${res.added} added, ${res.table.state.addresses.length} entries`,
  );
  return res;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { ref } = parseMatchArgs({}, 'Usage: pnpm alt:create --match <replay> [--run <id>]');
  createAlt(ref).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
