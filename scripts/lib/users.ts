// Second devnet test wallet (squad leaderboard). The faucet is closed, so its SOL comes from the
// project's own house key and its pUSDC is minted by the house (the pUSDC mint authority).
import {
  LAMPORTS_PER_SOL,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from '@solana/web3.js';
import { getAccount, getOrCreateAssociatedTokenAccount, mintTo } from '@solana/spl-token';
import { connection, envPubkey, loadKeypair, loadOrCreateKeypair } from './common.js';

const MIN_SOL = 0.02;
const TOP_UP_SOL = 0.03;
const MIN_USDC = 200n * 1_000_000n;

export async function ensureTestUser2(log: (m: string) => void = console.log) {
  const conn = connection();
  const house = loadKeypair('house');
  const { keypair: user, created } = loadOrCreateKeypair('test-user-2');
  if (created) log(`created .keys/test-user-2.json  ${user.publicKey.toBase58()}`);
  if ((await conn.getBalance(user.publicKey)) < MIN_SOL * LAMPORTS_PER_SOL) {
    await sendAndConfirmTransaction(
      conn,
      new Transaction().add(
        SystemProgram.transfer({
          fromPubkey: house.publicKey,
          toPubkey: user.publicKey,
          lamports: TOP_UP_SOL * LAMPORTS_PER_SOL,
        }),
      ),
      [house],
    );
    log(`test-user-2: topped up ${TOP_UP_SOL} SOL from the house key`);
  }
  const mint = envPubkey('USDC_MINT');
  const ata = await getOrCreateAssociatedTokenAccount(conn, house, mint, user.publicKey);
  const have = (await getAccount(conn, ata.address)).amount;
  if (have < MIN_USDC) {
    await mintTo(conn, house, mint, ata.address, house, MIN_USDC - have);
    log(`test-user-2: minted ${Number(MIN_USDC - have) / 1e6} pUSDC`);
  }
  return user;
}
