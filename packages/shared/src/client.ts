/** Node-side program client helpers (import from "@possession/shared/client"). */
import * as anchorNs from '@coral-xyz/anchor';
// Anchor is CommonJS: Node ESM exposes it as `default`, bundlers and CJS as the namespace itself.
const anchor = ((anchorNs as unknown as { default?: typeof anchorNs }).default ?? anchorNs) as typeof anchorNs;
const { AnchorProvider, BN, Program, Wallet, utils } = anchor;
type AnchorProvider = anchorNs.AnchorProvider;
type BN = anchorNs.BN;
type Program<T extends anchorNs.Idl = anchorNs.Idl> = anchorNs.Program<T>;
type Wallet = anchorNs.Wallet;
import {
  Connection,
  Ed25519Program,
  Keypair,
  PublicKey,
  Transaction,
  type TransactionInstruction,
} from '@solana/web3.js';
import nacl from 'tweetnacl';
import { EVENT_TYPE_CODE, TEAM_CODE, encodeEventMessage, matchIdHash } from './encoding.js';
import idl from './idl/possession.json' with { type: 'json' };
import type { Possession } from './idl/possession.js';
import type { EventType, Team } from './types.js';
import { ACTION_CODE, SIDE_CODE, encodeQuote, type QuoteFields } from './quote.js';
import type { MarketStatusName, Scope, Stat } from './markets.js';

export type { Possession };
export const POSSESSION_IDL = idl as Possession;

export function getProgram(connection: Connection, payer: Keypair): Program<Possession> {
  const provider = new AnchorProvider(connection, new Wallet(payer), { commitment: 'confirmed' });
  return new Program(POSSESSION_IDL, provider);
}

export function housePdas(programId: PublicKey) {
  const [houseConfig] = PublicKey.findProgramAddressSync([Buffer.from('house')], programId);
  const [vault] = PublicKey.findProgramAddressSync([Buffer.from('vault')], programId);
  return { houseConfig, vault };
}

/** On-chain id for a match. `runId` lets the same replay be played again under a fresh MatchState. */
export function onchainMatchId(matchId: string, runId?: string): Uint8Array {
  return matchIdHash(runId ? `${matchId}#${runId}` : matchId);
}

export function matchStatePda(programId: PublicKey, matchId: Uint8Array): PublicKey {
  return PublicKey.findProgramAddressSync(
    [Buffer.from('match'), Buffer.from(matchId)],
    programId,
  )[0];
}

export interface SignableEvent {
  seq: number;
  minute: number;
  type: EventType;
  team: Team;
}

export interface SignedEvent {
  message: Uint8Array;
  signature: Uint8Array;
  publicKey: PublicKey;
}

/** Ed25519-sign the canonical event message. */
export function signEvent(oracle: Keypair, matchId: Uint8Array, ev: SignableEvent): SignedEvent {
  const message = encodeEventMessage({ matchId, ...ev });
  return {
    message,
    signature: nacl.sign.detached(message, oracle.secretKey),
    publicKey: oracle.publicKey,
  };
}

export function ed25519VerifyIx(signed: SignedEvent): TransactionInstruction {
  return Ed25519Program.createInstructionWithPublicKey({
    publicKey: signed.publicKey.toBytes(),
    message: signed.message,
    signature: signed.signature,
  });
}

export async function ingestEventIx(
  program: Program<Possession>,
  relayer: PublicKey,
  matchId: Uint8Array,
  ev: SignableEvent,
): Promise<TransactionInstruction> {
  return program.methods
    .ingestEvent({
      seq: ev.seq,
      minute: ev.minute,
      eventType: EVENT_TYPE_CODE[ev.type],
      team: TEAM_CODE[ev.team],
    })
    .accountsPartial({ relayer, matchState: matchStatePda(program.programId, matchId) })
    .instruction();
}

/** [Ed25519 verify, ingest_event] — the transaction the oracle submits for each event. */
export async function buildIngestTx(
  program: Program<Possession>,
  relayer: PublicKey,
  matchId: Uint8Array,
  ev: SignableEvent,
  signed: SignedEvent,
): Promise<Transaction> {
  return new Transaction().add(
    ed25519VerifyIx(signed),
    await ingestEventIx(program, relayer, matchId, ev),
  );
}

export type MatchStatusName = 'scheduled' | 'live' | 'fullTime';

/** Anchor enum arg for set_status. */
export function statusArg(status: MatchStatusName) {
  return { [status]: {} } as never;
}

export function statusName(status: object): MatchStatusName {
  return Object.keys(status)[0] as MatchStatusName;
}

export { BN };

// ---------------------------------------------------------------- markets (phase 2)

export function marketPda(
  programId: PublicKey,
  matchState: PublicKey,
  marketId: number,
): PublicKey {
  const id = Buffer.alloc(2);
  id.writeUInt16LE(marketId);
  return PublicKey.findProgramAddressSync(
    [Buffer.from('market'), matchState.toBuffer(), id],
    programId,
  )[0];
}

export function positionPda(programId: PublicKey, market: PublicKey, owner: PublicKey): PublicKey {
  return PublicKey.findProgramAddressSync(
    [Buffer.from('position'), market.toBuffer(), owner.toBuffer()],
    programId,
  )[0];
}

/** Anchor enum args / decoding for Stat, Scope and MarketStatus. */
export const enumArg = (name: Stat | Scope) => ({ [name]: {} }) as never;
export const enumName = <T extends string>(value: object): T => Object.keys(value)[0] as T;
export const marketStatusName = (value: object) => enumName<MarketStatusName>(value);

export interface SignedQuote {
  fields: QuoteFields;
  message: Uint8Array;
  signature: Uint8Array;
  signer: PublicKey;
}

/** Ed25519-sign the canonical quote bytes. */
export function signQuote(quoteSigner: Keypair, fields: QuoteFields): SignedQuote {
  const message = encodeQuote(fields);
  return {
    fields,
    message,
    signature: nacl.sign.detached(message, quoteSigner.secretKey),
    signer: quoteSigner.publicKey,
  };
}

export function quoteVerifyIx(
  q: Pick<SignedQuote, 'message' | 'signature' | 'signer'>,
): TransactionInstruction {
  return Ed25519Program.createInstructionWithPublicKey({
    publicKey: q.signer.toBytes(),
    message: q.message,
    signature: q.signature,
  });
}

/** Anchor `Quote` arg from encoder fields. */
export function quoteArg(f: QuoteFields) {
  return {
    market: new PublicKey(f.market),
    owner: new PublicKey(f.owner),
    side: SIDE_CODE[f.side],
    action: ACTION_CODE[f.action],
    shares: new BN(f.shares.toString()),
    usdcAmount: new BN(f.usdcAmount.toString()),
    matchLastSeq: f.matchLastSeq,
    expiresAt: new BN(f.expiresAt.toString()),
    nonce: new BN(f.nonce.toString()),
  };
}

export interface TradeAccounts {
  matchState: PublicKey;
  market: PublicKey;
  owner: PublicKey;
  usdcMint: PublicKey;
  ownerTokenAccount: PublicKey;
  tokenProgram: PublicKey;
}

export async function tradeIx(
  program: Program<Possession>,
  fields: QuoteFields,
  accounts: TradeAccounts,
): Promise<TransactionInstruction> {
  const method = fields.action === 'buy' ? program.methods.buy : program.methods.sell;
  return method(quoteArg(fields))
    .accountsPartial({
      owner: accounts.owner,
      matchState: accounts.matchState,
      market: accounts.market,
      usdcMint: accounts.usdcMint,
      ownerTokenAccount: accounts.ownerTokenAccount,
      tokenProgram: accounts.tokenProgram,
    })
    .instruction();
}

/** [Ed25519 verify(quote), buy|sell] */
export async function buildTradeTx(
  program: Program<Possession>,
  quote: Pick<SignedQuote, 'fields' | 'message' | 'signature' | 'signer'>,
  accounts: TradeAccounts,
): Promise<Transaction> {
  return new Transaction().add(
    quoteVerifyIx(quote),
    await tradeIx(program, quote.fields, accounts),
  );
}

// ---------------------------------------------------------------- squads (phase 3)
export * from './squad-client.js';
export * from './rpc.js';

/**
 * Secret key from an env var: base58 (Phantom/Solana CLI export) or a JSON byte array.
 * Used on hosted deploys where .keys/ does not exist.
 */
export function keypairFromSecret(raw: string): Keypair {
  const v = raw.trim();
  if (v.startsWith('[')) return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(v) as number[]));
  return Keypair.fromSecretKey(utils.bytes.bs58.decode(v));
}
