/** Squad tracking: on-chain events -> SQLite -> live valuation on ws channel `squad:<pubkey>`. */
import { PublicKey } from '@solana/web3.js';
import type { HouseBot } from './bot.js';
import type { HouseChain } from './chain.js';
import type { SquadStore } from './store.js';
import { valueSquad, type PriceSource, type SquadState, type SquadValuation } from './valuation.js';

export interface SquadView extends SquadValuation {
  squad: string;
  owner: string;
  squadId: number;
  status: SquadState['status'];
  totalStake: number;
  payout: number | null;
  minute: number;
  seq: number;
}

export class SquadTracker {
  constructor(
    private readonly bot: HouseBot,
    private readonly chain: HouseChain,
    private readonly store: SquadStore,
    private readonly publish: (channel: string, payload: unknown) => void,
    private readonly log: (msg: string) => void = console.log,
  ) {}

  private get prices(): PriceSource {
    return {
      status: (m) => this.bot.book.markets.get(m)?.status,
      mid: (m, side) => this.bot.mid(m, side),
      sellValue: (m, side, shares) => this.bot.sellValue(m, side, shares),
      cashout: (legs) => this.bot.cashoutValues(legs),
    };
  }

  /** Σ winning shares of unsold legs (what claim_squad pays), from current market outcomes. */
  private payoutOf(s: SquadState): number {
    return s.legs.reduce((sum, l) => {
      if (l.sold) return sum;
      const st = this.bot.book.markets.get(l.market)?.status;
      const won = st && st !== 'open' && (st === 'resolvedYes') === (l.side === 'yes');
      return sum + (won ? l.shares : 0);
    }, 0);
  }

  /** Load every squad of the match from chain (recovers anything missed while offline). */
  async load(): Promise<number> {
    const squads = await this.chain.fetchSquads();
    for (const s of squads) this.save(s);
    return squads.length;
  }

  private save(s: SquadState): void {
    if (s.status === 'settled' && s.payout === undefined) s.payout = this.payoutOf(s);
    this.store.upsert(s);
  }

  /** Re-read a squad from chain after one of its events and publish its new value. */
  async onEvent(ev: { name: string; squad: string; data: Record<string, unknown> }): Promise<void> {
    const pk = new PublicKey(ev.squad);
    let s: SquadState | null = null;
    for (let i = 0; i < 6 && !s; i++) {
      s = await this.chain.fetchSquad(pk);
      if (s && ev.name === 'legSold' && !s.legs[Number(ev.data.legIndex)]?.sold) s = null;
      if (s && ev.name === 'squadSettled' && s.status !== 'settled') s = null;
      if (
        s &&
        ev.name === 'squadCashedOut' &&
        s.legs.filter((l) => l.sold).length < Number(ev.data.legsSold)
      )
        s = null;
      if (!s) await new Promise((r) => setTimeout(r, 500));
    }
    if (!s) return;
    if (ev.name === 'squadSettled') s.payout = Number(String(ev.data.totalPayout)) / 1e6;
    this.save(s);
    this.log(`squad ${ev.name} ${s.pubkey.slice(0, 8)}… (#${s.squadId}, ${s.legs.length} legs)`);
    this.publishOne(s);
  }

  view(s: SquadState): SquadView {
    const v = valueSquad(s, this.prices);
    return {
      squad: s.pubkey,
      owner: s.owner,
      squadId: s.squadId,
      status: s.status,
      totalStake: s.totalStake,
      payout: s.payout ?? null,
      minute: this.bot.book.match?.minute ?? 0,
      seq: this.bot.book.seq,
      ...v,
    };
  }

  get(pubkey: string): SquadView | undefined {
    const s = this.store.get(pubkey);
    return s ? this.view(s) : undefined;
  }

  private publishOne(s: SquadState): void {
    this.publish(`squad:${s.pubkey}`, { type: 'squad', ...this.view(s) });
  }

  /** After every event / fill: revalue and stream every squad of the match. */
  publishAll(): void {
    for (const s of this.store.byMatch(this.chain.matchState.toBase58())) this.publishOne(s);
  }

  byOwner(owner: string): SquadView[] {
    return this.store
      .byMatch(this.chain.matchState.toBase58())
      .filter((s) => s.owner === owner)
      .map((s) => this.view(s));
  }

  leaderboard() {
    return this.store
      .byMatch(this.chain.matchState.toBase58())
      .map((s) => this.view(s))
      .sort((a, b) => b.pnlPct - a.pnlPct)
      .map((v, i) => ({
        rank: i + 1,
        squad: v.squad,
        owner: v.owner,
        squadId: v.squadId,
        status: v.status,
        totalStake: v.totalStake,
        value: v.markValue,
        pnlPct: v.pnlPct,
      }));
  }
}
