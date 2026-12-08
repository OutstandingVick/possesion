import { EventParser, type Program } from '@coral-xyz/anchor';
import { Connection, Keypair, PublicKey } from '@solana/web3.js';
import type { Scope, Stat } from '@possession/shared';
import {
  enumName,
  getProgram,
  marketStatusName,
  matchStatePda,
  onchainMatchId,
  positionPda,
  squadStatusName,
  statusName,
  type Possession,
} from '@possession/shared/client';
import type { MatchSnapshot } from './book.js';
import type { SquadState } from './valuation.js';

export interface OnchainMarket {
  address: PublicKey;
  marketId: number;
  stat: Stat;
  scope: Scope;
  threshold: number;
  status: ReturnType<typeof marketStatusName>;
  resolvedMinute: number;
}

export interface FillEvent {
  market: string;
  owner: string;
  side: 'yes' | 'no';
  action: 'buy' | 'sell';
  shares: number;
  usdc: number;
  signature: string;
}

/** On-chain reads and keeper writes for one match. Pays fees with the house key. */
export class HouseChain {
  readonly program: Program<Possession>;
  readonly matchState: PublicKey;
  readonly matchId: Uint8Array;

  constructor(
    readonly connection: Connection,
    payer: Keypair,
    matchId: string,
    runId?: string,
  ) {
    this.program = getProgram(connection, payer);
    this.matchId = onchainMatchId(matchId, runId);
    this.matchState = matchStatePda(this.program.programId, this.matchId);
  }

  async fetchMatch(): Promise<MatchSnapshot | null> {
    const s = await this.program.account.matchState.fetchNullable(this.matchState);
    if (!s) return null;
    return {
      status: statusName(s.status),
      minute: s.minute,
      lastSeq: s.lastSeq,
      home: s.home,
      away: s.away,
    };
  }

  async fetchMarkets(): Promise<OnchainMarket[]> {
    const rows = await this.program.account.market.all([
      { memcmp: { offset: 8, bytes: this.matchState.toBase58() } },
    ]);
    return rows.map(({ publicKey, account }) => ({
      address: publicKey,
      marketId: account.marketId,
      stat: enumName<Stat>(account.stat),
      scope: enumName<Scope>(account.scope),
      threshold: account.threshold,
      status: marketStatusName(account.status),
      resolvedMinute: account.resolvedMinute,
    }));
  }

  async nextNonce(market: PublicKey, owner: PublicKey): Promise<bigint> {
    const pos = await this.program.account.position.fetchNullable(
      positionPda(this.program.programId, market, owner),
    );
    return BigInt(pos ? pos.nonce.toString() : '0') + 1n;
  }

  async resolve(market: PublicKey): Promise<string> {
    return this.program.methods
      .resolveMarket()
      .accountsPartial({ matchState: this.matchState, market })
      .rpc();
  }

  /** Stream Filled events from program logs. */
  onFills(cb: (fill: FillEvent) => void): number {
    const parser = new EventParser(this.program.programId, this.program.coder);
    return this.connection.onLogs(
      this.program.programId,
      (logs) => {
        if (logs.err) return;
        for (const ev of parser.parseLogs(logs.logs)) {
          if (ev.name !== 'filled' && ev.name !== 'Filled') continue;
          const d = ev.data as Record<string, { toString(): string } & object>;
          cb({
            market: String(d.market),
            owner: String(d.owner),
            side: Number(d.side) === 0 ? 'yes' : 'no',
            action: Number(d.action) === 0 ? 'buy' : 'sell',
            shares: Number(d.shares!.toString()) / 1e6,
            usdc: Number(d.usdc!.toString()) / 1e6,
            signature: logs.signature,
          });
        }
      },
      'confirmed',
    );
  }

  /** Every squad of this match, as stored on-chain (payout filled in later from market outcomes). */
  async fetchSquads(): Promise<SquadState[]> {
    const rows = await this.program.account.squad.all([
      { memcmp: { offset: 8 + 32, bytes: this.matchState.toBase58() } },
    ]);
    return rows.map(({ publicKey, account }) => squadFromAccount(publicKey, account));
  }

  async fetchSquad(pubkey: PublicKey): Promise<SquadState | null> {
    const a = await this.program.account.squad.fetchNullable(pubkey);
    return a ? squadFromAccount(pubkey, a) : null;
  }

  /** Stream SquadCreated / LegSold / SquadSettled events from program logs. */
  onSquadEvents(
    cb: (ev: {
      name: string;
      squad: string;
      signature: string;
      data: Record<string, unknown>;
    }) => void,
  ): number {
    const parser = new EventParser(this.program.programId, this.program.coder);
    const names = new Set(['squadCreated', 'legSold', 'squadSettled', 'squadCashedOut']);
    return this.connection.onLogs(
      this.program.programId,
      (logs) => {
        if (logs.err) return;
        for (const ev of parser.parseLogs(logs.logs)) {
          const name = ev.name.charAt(0).toLowerCase() + ev.name.slice(1);
          if (!names.has(name)) continue;
          const data = ev.data as Record<string, unknown>;
          cb({ name, squad: String(data.squad), signature: logs.signature, data });
        }
      },
      'confirmed',
    );
  }
}

type SquadAccount = Awaited<ReturnType<Program<Possession>['account']['squad']['fetch']>>;

const units = (v: { toString(): string }) => Number(v.toString()) / 1e6;

export function squadFromAccount(pubkey: PublicKey, a: SquadAccount): SquadState {
  return {
    pubkey: pubkey.toBase58(),
    owner: a.owner.toBase58(),
    matchState: a.matchState.toBase58(),
    squadId: a.squadId,
    totalStake: units(a.totalStake),
    status: squadStatusName(a.status),
    createdAt: Number(a.createdAt.toString()),
    legs: a.legs.map((l) => ({
      market: l.market.toBase58(),
      side: l.side === 0 ? 'yes' : 'no',
      shares: units(l.shares),
      costUsdc: units(l.costUsdc),
      sold: l.sold,
      soldUsdc: units(l.soldUsdc),
    })),
  };
}
