import { AnchorProvider, Program, Wallet } from '@coral-xyz/anchor';
import { Keypair, PublicKey } from '@solana/web3.js';
import idl from '../idl/possession.json' with { type: 'json' };
import type { Possession } from '../idl/possession.js';
import { connection } from './common.js';

/** Typed client. IDL is copied from target/ by "pnpm sync:idl" after anchor build. */
export function getProgram(payer: Keypair): Program<Possession> {
  const provider = new AnchorProvider(connection(), new Wallet(payer), { commitment: 'confirmed' });
  return new Program(idl as Possession, provider);
}

export function housePdas(programId: PublicKey) {
  const [houseConfig] = PublicKey.findProgramAddressSync([Buffer.from('house')], programId);
  const [vault] = PublicKey.findProgramAddressSync([Buffer.from('vault')], programId);
  return { houseConfig, vault };
}
