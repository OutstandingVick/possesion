import { PublicKey } from '@solana/web3.js';
import { createMint, getMint, getOrCreateAssociatedTokenAccount, mintTo } from '@solana/spl-token';
import { USDC_DECIMALS, connection, loadKeypair, toBaseUnits, updateEnv } from './lib/common.js';

const HOUSE_AMOUNT = 100_000;
const TEST_USER_AMOUNT = 1_000;

async function mint(mintPk: PublicKey, owner: PublicKey, label: string, amount: number) {
  const conn = connection();
  const house = loadKeypair('house');
  const ata = await getOrCreateAssociatedTokenAccount(conn, house, mintPk, owner);
  await mintTo(conn, house, mintPk, ata.address, house, toBaseUnits(amount));
  console.log(
    `  minted ${amount.toLocaleString('en-US')} pUSDC to ${label} (${ata.address.toBase58()})`,
  );
}

async function main() {
  const conn = connection();
  const house = loadKeypair('house');
  const testUser = loadKeypair('test-user');

  let mintPk: PublicKey | undefined;
  const existing = process.env.USDC_MINT;
  if (existing) {
    try {
      const info = await getMint(conn, new PublicKey(existing));
      mintPk = info.address;
      console.log(
        `pUSDC mint ${mintPk.toBase58()} already exists (decimals ${info.decimals}); skipping`,
      );
      return;
    } catch {
      console.log(`USDC_MINT ${existing} not found on-chain; creating a new mint`);
    }
  }
  mintPk = await createMint(conn, house, house.publicKey, null, USDC_DECIMALS);
  updateEnv({ USDC_MINT: mintPk.toBase58() });
  console.log(
    `created pUSDC mint ${mintPk.toBase58()} (6 decimals, authority = house); saved to .env`,
  );

  await mint(mintPk, house.publicKey, 'house', HOUSE_AMOUNT);
  await mint(mintPk, testUser.publicKey, 'test-user', TEST_USER_AMOUNT);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
