import { resolve } from 'node:path';
import { getAccount, getAssociatedTokenAddressSync } from '@solana/spl-token';
import { loadReplay, scoreFromEvents } from '@possession/shared/replay';
import { ROOT, connection, envPubkey, fromBaseUnits, loadKeypair } from './lib/common.js';
import { getProgram, housePdas } from './lib/program.js';

const REPLAY = resolve(ROOT, 'data/replays/liv-mun-2026-11-22.json');

async function tokenBalance(address: import('@solana/web3.js').PublicKey): Promise<string> {
  try {
    return `${fromBaseUnits((await getAccount(connection(), address)).amount)} pUSDC`;
  } catch {
    return 'account not found';
  }
}

async function main() {
  const house = loadKeypair('house');
  const testUser = loadKeypair('test-user');
  const usdcMint = envPubkey('USDC_MINT');
  const program = getProgram(house);
  const { houseConfig, vault } = housePdas(program.programId);

  console.log(`Program ID:        ${program.programId.toBase58()}`);
  console.log(`  .env PROGRAM_ID: ${process.env.PROGRAM_ID ?? '(unset)'}`);

  console.log(`\nHouseConfig ${houseConfig.toBase58()}`);
  try {
    const cfg = await program.account.houseConfig.fetch(houseConfig);
    console.log(`  authority:     ${cfg.authority.toBase58()}`);
    console.log(`  oracle_pubkey: ${cfg.oraclePubkey.toBase58()}`);
    console.log(`  usdc_mint:     ${cfg.usdcMint.toBase58()}`);
    console.log(`  vault_bump:    ${cfg.vaultBump}`);
  } catch {
    console.log('  not initialized (run "pnpm setup:house")');
  }

  console.log(`\nVault ${vault.toBase58()}: ${await tokenBalance(vault)}`);
  const userAta = getAssociatedTokenAddressSync(usdcMint, testUser.publicKey);
  console.log(`Test user ${testUser.publicKey.toBase58()}: ${await tokenBalance(userAta)}`);

  const replay = loadReplay(REPLAY);
  const score = scoreFromEvents(replay.events);
  console.log(`\nReplay ${replay.matchId} (${replay.venue ?? 'unknown venue'})`);
  console.log(`  events: ${replay.events.length}`);
  for (const ev of replay.events) {
    console.log(
      `  #${ev.seq} ${String(ev.minute).padStart(2)}'  ${ev.type.padEnd(5)} ${ev.team.padEnd(4)} ${ev.detail ? `(${ev.detail}) ` : ''}${ev.player ?? ''}`,
    );
  }
  console.log(`  final score: ${replay.home} ${score.home}–${score.away} ${replay.away}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
