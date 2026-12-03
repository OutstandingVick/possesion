import { BN } from '@coral-xyz/anchor';
import { TOKEN_PROGRAM_ID, getAccount, getAssociatedTokenAddressSync } from '@solana/spl-token';
import { connection, envPubkey, fromBaseUnits, loadKeypair, toBaseUnits } from './lib/common.js';
import { getProgram, housePdas } from './lib/program.js';

const VAULT_FUNDING = 50_000;

async function main() {
  const conn = connection();
  const house = loadKeypair('house');
  const oracle = loadKeypair('oracle');
  const usdcMint = envPubkey('USDC_MINT');
  const program = getProgram(house);
  const { houseConfig, vault } = housePdas(program.programId);

  console.log(`program      ${program.programId.toBase58()}`);
  console.log(`house config ${houseConfig.toBase58()}`);
  console.log(`vault        ${vault.toBase58()}`);

  if (await conn.getAccountInfo(houseConfig)) {
    console.log('house already initialized; skipping initialize_house');
  } else {
    const sig = await program.methods
      .initializeHouse(oracle.publicKey)
      .accounts({ authority: house.publicKey, usdcMint, tokenProgram: TOKEN_PROGRAM_ID })
      .rpc();
    console.log(`initialize_house ok: ${sig}`);
  }

  const vaultBalance = (await getAccount(conn, vault)).amount;
  if (vaultBalance >= toBaseUnits(VAULT_FUNDING)) {
    console.log(`vault already holds ${fromBaseUnits(vaultBalance)} pUSDC; skipping fund_vault`);
    return;
  }
  const sig = await program.methods
    .fundVault(new BN(toBaseUnits(VAULT_FUNDING).toString()))
    .accounts({
      funder: house.publicKey,
      tokenProgram: TOKEN_PROGRAM_ID,
      funderTokenAccount: getAssociatedTokenAddressSync(usdcMint, house.publicKey),
    })
    .rpc();
  console.log(`fund_vault ${VAULT_FUNDING.toLocaleString('en-US')} pUSDC ok: ${sig}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
