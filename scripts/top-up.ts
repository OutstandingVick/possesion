/**
 * pnpm top-up — refill the demo treasury.
 *   pUSDC: mints test pUSDC into the house vault up to --vault (default 50,000). Free: devnet test token.
 *   SOL:   only with --sol <amount>, moved from your Solana CLI wallet (FUNDER_KEYPAIR, default
 *          ~/.config/solana/id.json) to the house key. Nothing moves without the flag.
 * Prints balances before and after.
 */
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import {
  Keypair,
  LAMPORTS_PER_SOL,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from '@solana/web3.js';
import { getAccount, mintTo } from '@solana/spl-token';
import { USDC_DECIMALS, connection, envPubkey, loadKeypair, toBaseUnits } from './lib/common.js';
import { getProgram, housePdas } from './lib/program.js';

const { values } = parseArgs({
  options: {
    vault: { type: 'string', default: '50000' },
    sol: { type: 'string' },
  },
});

async function balances() {
  const conn = connection();
  const house = loadKeypair('house');
  const { vault } = housePdas(getProgram(house).programId);
  const sol = (await conn.getBalance(house.publicKey)) / LAMPORTS_PER_SOL;
  const usdc = Number((await getAccount(conn, vault)).amount) / 10 ** USDC_DECIMALS;
  return { house, vault, sol, usdc };
}

async function main() {
  const conn = connection();
  const before = await balances();
  console.log(`house ${before.house.publicKey.toBase58()}  ${before.sol.toFixed(3)} SOL`);
  console.log(`vault ${before.vault.toBase58()}  ${before.usdc.toLocaleString('en-US')} pUSDC`);

  const target = Number(values.vault);
  if (before.usdc < target) {
    const amount = Math.ceil(target - before.usdc);
    const mint = envPubkey('USDC_MINT');
    await mintTo(conn, before.house, mint, before.vault, before.house, toBaseUnits(amount));
    console.log(`  minted ${amount.toLocaleString('en-US')} pUSDC into the vault`);
  }

  if (values.sol) {
    const amount = Number(values.sol);
    if (!(amount > 0 && amount <= 5)) throw new Error('--sol must be between 0 and 5');
    const path = (process.env.FUNDER_KEYPAIR ?? resolve(homedir(), '.config/solana/id.json')).replace(/^~(?=\/)/, homedir());
    const funder = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(path, 'utf8'))));
    const tx = new Transaction().add(
      SystemProgram.transfer({
        fromPubkey: funder.publicKey,
        toPubkey: before.house.publicKey,
        lamports: Math.round(amount * LAMPORTS_PER_SOL),
      }),
    );
    const sig = await sendAndConfirmTransaction(conn, tx, [funder]);
    console.log(`  sent ${amount} SOL from ${funder.publicKey.toBase58()} (${sig})`);
  } else if (before.sol < 0.3) {
    console.log('  house SOL is low: re-run with --sol 0.5 (or airdrop at faucet.solana.com)');
  }

  const after = await balances();
  console.log(`after: ${after.sol.toFixed(3)} SOL, ${after.usdc.toLocaleString('en-US')} pUSDC`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
