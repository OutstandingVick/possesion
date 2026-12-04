import { BN } from '@coral-xyz/anchor';
import { TOKEN_PROGRAM_ID, getAccount, getAssociatedTokenAddressSync } from '@solana/spl-token';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { Keypair, PublicKey } from '@solana/web3.js';
import { connection, envPubkey, fromBaseUnits, loadKeypair, toBaseUnits } from './lib/common.js';
import { getProgram, housePdas } from './lib/program.js';

const VAULT_FUNDING = 50_000;

const BPF_LOADER_UPGRADEABLE = new PublicKey('BPFLoaderUpgradeab1e11111111111111111111111');

/** initialize_house must be signed by the program's upgrade authority (UPGRADE_AUTHORITY_KEYPAIR, default ~/.config/solana/id.json). */
function loadUpgradeAuthority(): Keypair {
  const configured = process.env.UPGRADE_AUTHORITY_KEYPAIR || '~/.config/solana/id.json';
  const path = resolve(configured.replace(/^~(?=\/)/, homedir()));
  if (!existsSync(path)) throw new Error(`Upgrade authority keypair not found at ${path}`);
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(path, 'utf8')) as number[]));
}

async function main() {
  const conn = connection();
  const house = loadKeypair('house');
  const oracle = loadKeypair('oracle');
  const quoter = loadKeypair('quoter');
  const usdcMint = envPubkey('USDC_MINT');
  const program = getProgram(house);
  const { houseConfig, vault } = housePdas(program.programId);

  console.log(`program      ${program.programId.toBase58()}`);
  console.log(`house config ${houseConfig.toBase58()}`);
  console.log(`vault        ${vault.toBase58()}`);

  if (await conn.getAccountInfo(houseConfig)) {
    console.log('house already initialized; skipping initialize_house');
  } else {
    const upgradeAuthority = loadUpgradeAuthority();
    const [programData] = PublicKey.findProgramAddressSync(
      [program.programId.toBuffer()],
      BPF_LOADER_UPGRADEABLE,
    );
    const sig = await program.methods
      .initializeHouse(house.publicKey, oracle.publicKey, quoter.publicKey)
      .accountsPartial({
        upgradeAuthority: upgradeAuthority.publicKey,
        programData,
        usdcMint,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .signers([upgradeAuthority])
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
