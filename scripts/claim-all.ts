import { pathToFileURL } from 'node:url';
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync } from '@solana/spl-token';
import type { Keypair } from '@solana/web3.js';
import { fromUnits } from '@possession/shared';
import { marketStatusName, positionPda } from '@possession/shared/client';
import { envPubkey, loadKeypair } from './lib/common.js';
import {
  LIV_MUN_MARKETS,
  marketLabel,
  matchPdas,
  parseMatchArgs,
  program,
  type MatchRef,
} from './lib/match.js';

/** Claim every resolved winning position of `user`. Returns pUSDC paid per market id. */
export async function claimAll(
  ref: MatchRef,
  opts: { user?: Keypair; log?: (m: string) => void } = {},
) {
  const user = opts.user ?? loadKeypair('test-user');
  const log = opts.log ?? console.log;
  const p = program(user);
  const usdcMint = envPubkey('USDC_MINT');
  const { market } = matchPdas(p.programId, ref);
  const paid = new Map<number, number>();

  for (const def of LIV_MUN_MARKETS) {
    const pda = market(def.marketId);
    const [m, pos] = await Promise.all([
      p.account.market.fetchNullable(pda),
      p.account.position.fetchNullable(positionPda(p.programId, pda, user.publicKey)),
    ]);
    if (!m || !pos) continue;
    const status = marketStatusName(m.status);
    const winning =
      status === 'resolvedYes' ? pos.yesShares : status === 'resolvedNo' ? pos.noShares : null;
    const label = `#${def.marketId} ${marketLabel(def, ref)}`;
    if (!winning || winning.isZero()) {
      log(`  ${label}: nothing to claim (${status})`);
      continue;
    }
    await p.methods
      .claim()
      .accountsPartial({
        owner: user.publicKey,
        market: pda,
        usdcMint,
        ownerTokenAccount: getAssociatedTokenAddressSync(usdcMint, user.publicKey),
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc();
    const usdc = fromUnits(BigInt(winning.toString()));
    paid.set(def.marketId, usdc);
    log(`  ${label}: claimed ${usdc.toFixed(4)} pUSDC`);
  }
  return paid;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { ref } = parseMatchArgs({}, 'Usage: pnpm claim:all --match <replay> [--run <id>]');
  claimAll(ref).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
