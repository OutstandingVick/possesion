/** Squad helpers (re-exported from "@possession/shared/client"). */
import * as anchorNs from '@coral-xyz/anchor';
import type { Program } from '@coral-xyz/anchor';
// Anchor is CommonJS: Node ESM exposes it as `default`, bundlers and CJS as the namespace itself.
const { BN } = ((anchorNs as unknown as { default?: typeof anchorNs }).default ?? anchorNs) as typeof anchorNs;
type BN = anchorNs.BN;
import {
  AddressLookupTableAccount,
  Ed25519Program,
  type Keypair,
  PublicKey,
  SYSVAR_INSTRUCTIONS_PUBKEY,
  SystemProgram,
  type TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
} from '@solana/web3.js';
import nacl from 'tweetnacl';
import type { Possession } from './idl/possession.js';
import { SIDE_CODE } from './quote.js';
import { encodeSquadQuote, type SquadQuoteFields } from './squad-quote.js';
import { encodeCashoutQuote, type CashoutQuoteFields } from './cashout-quote.js';

export function squadPda(
  programId: PublicKey,
  matchState: PublicKey,
  owner: PublicKey,
  squadId: number,
): PublicKey {
  const id = Buffer.alloc(4);
  id.writeUInt32LE(squadId);
  return PublicKey.findProgramAddressSync(
    [Buffer.from('squad'), matchState.toBuffer(), owner.toBuffer(), id],
    programId,
  )[0];
}

export interface SignedSquadQuote {
  fields: SquadQuoteFields;
  message: Uint8Array;
  signature: Uint8Array;
  signer: PublicKey;
}

export function signSquadQuote(quoteSigner: Keypair, fields: SquadQuoteFields): SignedSquadQuote {
  const message = encodeSquadQuote(fields);
  return {
    fields,
    message,
    signature: nacl.sign.detached(message, quoteSigner.secretKey),
    signer: quoteSigner.publicKey,
  };
}

export function squadVerifyIx(
  q: Pick<SignedSquadQuote, 'message' | 'signature' | 'signer'>,
): TransactionInstruction {
  return Ed25519Program.createInstructionWithPublicKey({
    publicKey: q.signer.toBytes(),
    message: q.message,
    signature: q.signature,
  });
}

/** Anchor `SquadQuote` arg from encoder fields. */
export function squadQuoteArg(f: SquadQuoteFields) {
  return {
    owner: new PublicKey(f.owner),
    matchState: new PublicKey(f.matchState),
    squadId: f.squadId,
    legs: f.legs.map((l) => ({
      market: new PublicKey(l.market),
      side: SIDE_CODE[l.side],
      shares: new BN(l.shares.toString()),
      usdcAmount: new BN(l.usdcAmount.toString()),
    })),
    totalUsdc: new BN(f.totalUsdc.toString()),
    matchLastSeq: f.matchLastSeq,
    expiresAt: new BN(f.expiresAt.toString()),
    nonce: new BN(f.nonce.toString()),
  };
}

export interface SquadAccounts {
  owner: PublicKey;
  usdcMint: PublicKey;
  ownerTokenAccount: PublicKey;
  tokenProgram: PublicKey;
}

export async function buySquadIx(
  program: Program<Possession>,
  fields: SquadQuoteFields,
  accounts: SquadAccounts,
): Promise<TransactionInstruction> {
  const matchState = new PublicKey(fields.matchState);
  return program.methods
    .buySquad(squadQuoteArg(fields))
    .accountsPartial({
      owner: accounts.owner,
      matchState,
      squad: squadPda(program.programId, matchState, accounts.owner, fields.squadId),
      usdcMint: accounts.usdcMint,
      ownerTokenAccount: accounts.ownerTokenAccount,
      tokenProgram: accounts.tokenProgram,
    })
    .remainingAccounts(
      fields.legs.map((l) => ({
        pubkey: new PublicKey(l.market),
        isSigner: false,
        isWritable: true,
      })),
    )
    .instruction();
}

/** Accounts every squad tx in a match shares: the Address Lookup Table's contents. */
export function squadLookupAddresses(
  programId: PublicKey,
  opts: {
    houseConfig: PublicKey;
    vault: PublicKey;
    usdcMint: PublicKey;
    tokenProgram: PublicKey;
    matchState: PublicKey;
    markets: PublicKey[];
  },
): PublicKey[] {
  return [
    programId,
    opts.houseConfig,
    opts.vault,
    opts.usdcMint,
    opts.tokenProgram,
    SystemProgram.programId,
    SYSVAR_INSTRUCTIONS_PUBKEY,
    Ed25519Program.programId,
    opts.matchState,
    ...opts.markets,
  ];
}

/** v0 transaction for [ed25519 verify, ix] using the match's lookup table. */
export function buildV0Tx(
  payer: PublicKey,
  blockhash: string,
  ixs: TransactionInstruction[],
  lookupTables: AddressLookupTableAccount[],
): VersionedTransaction {
  const msg = new TransactionMessage({
    payerKey: payer,
    recentBlockhash: blockhash,
    instructions: ixs,
  }).compileToV0Message(lookupTables);
  return new VersionedTransaction(msg);
}

/** Serialized size in bytes (throws via web3.js if over the 1232-byte limit at serialize time). */
export const txSize = (tx: VersionedTransaction): number => tx.serialize().length;

export async function sellLegIx(
  program: Program<Possession>,
  quoteArg: unknown,
  opts: SquadAccounts & {
    squad: PublicKey;
    matchState: PublicKey;
    market: PublicKey;
    legIndex: number;
  },
): Promise<TransactionInstruction> {
  return program.methods
    .sellLeg(quoteArg as never, opts.legIndex)
    .accountsPartial({
      owner: opts.owner,
      matchState: opts.matchState,
      squad: opts.squad,
      market: opts.market,
      usdcMint: opts.usdcMint,
      ownerTokenAccount: opts.ownerTokenAccount,
      tokenProgram: opts.tokenProgram,
    })
    .instruction();
}

export async function claimSquadIx(
  program: Program<Possession>,
  opts: SquadAccounts & { squad: PublicKey; markets: PublicKey[] },
): Promise<TransactionInstruction> {
  return program.methods
    .claimSquad()
    .accountsPartial({
      owner: opts.owner,
      squad: opts.squad,
      usdcMint: opts.usdcMint,
      ownerTokenAccount: opts.ownerTokenAccount,
      tokenProgram: opts.tokenProgram,
    })
    .remainingAccounts(
      opts.markets.map((pubkey) => ({ pubkey, isSigner: false, isWritable: false })),
    )
    .instruction();
}

export const squadStatusName = (v: object) => Object.keys(v)[0] as 'active' | 'settled';

// ---------------------------------------------------------------- whole-slip cash out
export interface SignedCashoutQuote {
  fields: CashoutQuoteFields;
  message: Uint8Array;
  signature: Uint8Array;
  signer: PublicKey;
}

export function signCashoutQuote(
  quoteSigner: Keypair,
  fields: CashoutQuoteFields,
): SignedCashoutQuote {
  const message = encodeCashoutQuote(fields);
  return {
    fields,
    message,
    signature: nacl.sign.detached(message, quoteSigner.secretKey),
    signer: quoteSigner.publicKey,
  };
}

/** Anchor `CashoutQuote` arg from encoder fields. */
export function cashoutQuoteArg(f: CashoutQuoteFields) {
  return {
    owner: new PublicKey(f.owner),
    squad: new PublicKey(f.squad),
    legs: f.legs.map((l) => ({
      legIndex: l.legIndex,
      market: new PublicKey(l.market),
      shares: new BN(l.shares.toString()),
      usdcAmount: new BN(l.usdcAmount.toString()),
    })),
    totalUsdc: new BN(f.totalUsdc.toString()),
    matchLastSeq: f.matchLastSeq,
    expiresAt: new BN(f.expiresAt.toString()),
    nonce: new BN(f.nonce.toString()),
  };
}

/** cashout_squad ix: one writable Market per quoted leg, in quote order. */
export async function cashoutSquadIx(
  program: Program<Possession>,
  fields: CashoutQuoteFields,
  opts: SquadAccounts & { matchState: PublicKey },
): Promise<TransactionInstruction> {
  return program.methods
    .cashoutSquad(cashoutQuoteArg(fields))
    .accountsPartial({
      owner: opts.owner,
      matchState: opts.matchState,
      squad: new PublicKey(fields.squad),
      usdcMint: opts.usdcMint,
      ownerTokenAccount: opts.ownerTokenAccount,
      tokenProgram: opts.tokenProgram,
    })
    .remainingAccounts(
      fields.legs.map((l) => ({
        pubkey: new PublicKey(l.market),
        isSigner: false,
        isWritable: true,
      })),
    )
    .instruction();
}
