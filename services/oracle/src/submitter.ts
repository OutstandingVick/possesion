import type { Program } from '@coral-xyz/anchor';
import { Connection, Keypair, PublicKey } from '@solana/web3.js';
import type { MatchEvent } from '@possession/shared';
import {
  buildIngestTx,
  getProgram,
  matchStatePda,
  statusArg,
  statusName,
  type MatchStatusName,
  type Possession,
  type SignedEvent,
} from '@possession/shared/client';

export interface TeamCounts {
  goals: number;
  cards: number;
  corners: number;
  shotsOnTarget: number;
}

export interface OnchainMatch {
  status: MatchStatusName;
  minute: number;
  lastSeq: number;
  home: TeamCounts;
  away: TeamCounts;
}

export interface SubmitOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  log?: (msg: string) => void;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Writes oracle output on-chain: init, status changes and signed events (in order, with retries). */
export class ChainSubmitter {
  readonly program: Program<Possession>;
  readonly matchState: PublicKey;
  private readonly maxAttempts: number;
  private readonly baseDelayMs: number;
  private readonly log: (msg: string) => void;

  constructor(
    readonly connection: Connection,
    private readonly oracle: Keypair,
    readonly matchId: Uint8Array,
    opts: SubmitOptions = {},
  ) {
    this.program = getProgram(connection, oracle);
    this.matchState = matchStatePda(this.program.programId, matchId);
    this.maxAttempts = opts.maxAttempts ?? 8;
    this.baseDelayMs = opts.baseDelayMs ?? 1_000;
    this.log = opts.log ?? console.log;
  }

  async fetch(): Promise<OnchainMatch | null> {
    const raw = await this.program.account.matchState.fetchNullable(this.matchState);
    if (!raw) return null;
    return {
      status: statusName(raw.status),
      minute: raw.minute,
      lastSeq: raw.lastSeq,
      home: raw.home,
      away: raw.away,
    };
  }

  /** Create the MatchState with the house key (house authority only). */
  async initMatch(house: Keypair): Promise<string> {
    const asHouse = getProgram(this.connection, house);
    return asHouse.methods
      .initMatch([...this.matchId])
      .accountsPartial({ authority: house.publicKey })
      .rpc();
  }

  async setStatus(status: 'live' | 'fullTime'): Promise<string> {
    return this.withRetry(`set_status ${status}`, async () => {
      const current = await this.fetch();
      if (current && current.status === status) return 'already-set';
      return this.program.methods
        .setStatus(statusArg(status))
        .accountsPartial({ oracle: this.oracle.publicKey, matchState: this.matchState })
        .rpc();
    });
  }

  /**
   * Submit [Ed25519 verify, ingest_event] and wait for confirmation. Retries with backoff;
   * before each retry it checks whether the event already landed, so a seq is never skipped or doubled.
   */
  async submitEvent(event: MatchEvent, signed: SignedEvent): Promise<string> {
    return this.withRetry(`ingest seq ${event.seq}`, async () => {
      const current = await this.fetch();
      if (current && current.lastSeq >= event.seq) return 'already-ingested';
      const tx = await buildIngestTx(
        this.program,
        this.oracle.publicKey,
        this.matchId,
        event,
        signed,
      );
      return this.program.provider.sendAndConfirm!(tx, [], { commitment: 'confirmed' });
    });
  }

  private async withRetry(label: string, fn: () => Promise<string>): Promise<string> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= this.maxAttempts; attempt++) {
      try {
        return await fn();
      } catch (err) {
        lastError = err;
        const wait = Math.min(this.baseDelayMs * 2 ** (attempt - 1), 15_000);
        this.log(
          `  ${label}: attempt ${attempt} failed (${String(err).split('\n')[0]}); retrying in ${wait}ms`,
        );
        await sleep(wait);
      }
    }
    throw new Error(`${label} failed after ${this.maxAttempts} attempts: ${String(lastError)}`);
  }
}
