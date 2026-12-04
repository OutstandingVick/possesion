/** Node-side program client helpers (import from "@possession/shared/client"). */
import { AnchorProvider, BN, Program, Wallet } from '@coral-xyz/anchor';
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
