// v1 -> v2 HouseConfig migration: reallocs the existing ["house"] PDA in place and sets quote_signer.
import { housePdas } from '@possession/shared/client';
import { connection, loadKeypair } from './lib/common.js';
import { program as getProgram } from './lib/match.js';

const V1_LEN = 106;

async function main() {
  const house = loadKeypair('house');
  const quoter = loadKeypair('quoter');
  const program = getProgram(house);
  const { houseConfig } = housePdas(program.programId);
  const info = await connection().getAccountInfo(houseConfig);
  if (!info) throw new Error('HouseConfig not found; run "pnpm setup:house" first');

  if (info.data.length === V1_LEN) {
    const sig = await program.methods
      .migrateHouseConfig(quoter.publicKey)
      .accountsPartial({ authority: house.publicKey })
      .rpc();
    console.log(
      `migrated HouseConfig v1 -> v2 (quote_signer ${quoter.publicKey.toBase58()}): ${sig}`,
    );
    return;
  }
  const cfg = await program.account.houseConfig.fetch(houseConfig);
  if (cfg.quoteSigner.equals(quoter.publicKey)) {
    console.log(`HouseConfig already v2 with quote_signer ${quoter.publicKey.toBase58()}`);
    return;
  }
  const sig = await program.methods
    .setQuoteSigner(quoter.publicKey)
    .accountsPartial({ authority: house.publicKey })
    .rpc();
  console.log(`set quote_signer ${quoter.publicKey.toBase58()}: ${sig}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
