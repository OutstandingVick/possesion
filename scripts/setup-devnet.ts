import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import {
  Keypair,
  LAMPORTS_PER_SOL,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from '@solana/web3.js';
import { KEY_NAMES, connection, loadOrCreateKeypair, sleep, sol, updateEnv } from './lib/common.js';

/** Minimum SOL each key should hold. */
/** quoter only signs off-chain quotes, so it needs no SOL. */
const TARGET_SOL: Record<string, number> = { oracle: 0.1, house: 0.5, 'test-user': 0.1, quoter: 0 };
const AIRDROP_SOL = 1;
const MAX_ATTEMPTS = 5;

const ENV_KEYS = {
  oracle: 'ORACLE_PUBKEY',
  house: 'HOUSE_PUBKEY',
  'test-user': 'TEST_USER_PUBKEY',
  quoter: 'QUOTER_PUBKEY',
};

async function airdrop(
  name: string,
  pubkey: import('@solana/web3.js').PublicKey,
): Promise<boolean> {
  const conn = connection();
  const balance = await conn.getBalance(pubkey);
  // Re-runs only top up keys that have dropped below half their target.
  if (balance >= (TARGET_SOL[name] ?? 0.1) * 0.5 * LAMPORTS_PER_SOL) {
    console.log(`  ${name}: ${sol(balance)} SOL (enough, skipping airdrop)`);
    return true;
  }
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const sig = await conn.requestAirdrop(pubkey, AIRDROP_SOL * LAMPORTS_PER_SOL);
      await conn.confirmTransaction({ signature: sig, ...(await conn.getLatestBlockhash()) });
      console.log(
        `  ${name}: airdropped ${AIRDROP_SOL} SOL -> ${sol(await conn.getBalance(pubkey))} SOL`,
      );
      return true;
    } catch (err) {
      if (/\b410\b|faucet is closed/i.test((err as Error).message)) {
        console.log(`  ${name}: the RPC faucet is closed on this cluster; not retrying`);
        break;
      }
      const wait = 2 ** attempt * 1000;
      console.log(
        `  ${name}: airdrop attempt ${attempt} failed (${(err as Error).message.split('\n')[0]}); retrying in ${wait / 1000}s`,
      );
      await sleep(wait);
    }
  }
  if (await fundFromWallet(name, pubkey)) return true;
  console.log(
    `  ${name}: devnet faucet unavailable; set FUNDER_KEYPAIR in .env to top up from your own devnet wallet, or`,
  );
  console.log(`  ${name}: fund ${pubkey.toBase58()} at https://faucet.solana.com (devnet).`);
  return false;
}

/** Opt-in fallback when the faucet is closed: top up from the wallet at FUNDER_KEYPAIR (~ expanded). */
async function fundFromWallet(
  name: string,
  pubkey: import('@solana/web3.js').PublicKey,
): Promise<boolean> {
  const configured = process.env.FUNDER_KEYPAIR;
  if (!configured) return false;
  const path = resolve(configured.replace(/^~(?=\/)/, homedir()));
  if (!existsSync(path)) {
    console.log(`  ${name}: FUNDER_KEYPAIR ${path} not found`);
    return false;
  }
  const funder = Keypair.fromSecretKey(
    Uint8Array.from(JSON.parse(readFileSync(path, 'utf8')) as number[]),
  );
  const conn = connection();
  const lamports =
    Math.round((TARGET_SOL[name] ?? 0.1) * LAMPORTS_PER_SOL) - (await conn.getBalance(pubkey));
  if ((await conn.getBalance(funder.publicKey)) < lamports + 0.5 * LAMPORTS_PER_SOL) {
    console.log(`  ${name}: FUNDER_KEYPAIR ${funder.publicKey.toBase58()} is too low to top up`);
    return false;
  }
  await sendAndConfirmTransaction(
    conn,
    new Transaction().add(
      SystemProgram.transfer({ fromPubkey: funder.publicKey, toPubkey: pubkey, lamports }),
    ),
    [funder],
  );
  console.log(
    `  ${name}: topped up from FUNDER_KEYPAIR -> ${sol(await conn.getBalance(pubkey))} SOL`,
  );
  return true;
}

async function main() {
  const env: Record<string, string> = {};
  const keys = KEY_NAMES.map((name) => {
    const { keypair, created } = loadOrCreateKeypair(name);
    console.log(
      `${created ? 'created' : 'reused '} .keys/${name}.json  ${keypair.publicKey.toBase58()}`,
    );
    env[ENV_KEYS[name]] = keypair.publicKey.toBase58();
    return { name, keypair };
  });
  updateEnv(env);
  console.log('wrote ORACLE_PUBKEY, HOUSE_PUBKEY, TEST_USER_PUBKEY, QUOTER_PUBKEY to .env');

  console.log('airdropping devnet SOL...');
  let ok = true;
  for (const { name, keypair } of keys) ok = (await airdrop(name, keypair.publicKey)) && ok;
  if (!ok) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
