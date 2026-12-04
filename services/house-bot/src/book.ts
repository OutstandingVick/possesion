import {
  countFor,
  describeMarket,
  type MarketDef,
  type MarketStatusName,
  type Scope,
  type Stat,
} from '@possession/shared';
import { Lmsr, clampPrice } from './lmsr.js';
import { fairValue, type Rates } from './poisson.js';

export interface MatchSnapshot {
  status: 'scheduled' | 'live' | 'fullTime';
  minute: number;
  lastSeq: number;
  home: { goals: number; cards: number; corners: number; shotsOnTarget: number };
  away: { goals: number; cards: number; corners: number; shotsOnTarget: number };
}

export interface BookMarket {
  address: string;
  def: Pick<MarketDef, 'marketId' | 'stat' | 'scope' | 'threshold'>;
  label: string;
  status: MarketStatusName;
  lmsr: Lmsr;
  fair: number;
  resolvedMinute: number;
}

/** Off-chain LMSR state for every market of one match. */
export class Book {
  readonly markets = new Map<string, BookMarket>();
  seq = -1;
  match?: MatchSnapshot;
  /** Latest match minute from the oracle clock (ticks run ahead of the last on-chain event). */
  clock = 0;

  constructor(
    private readonly rates: Rates,
    private readonly b: number,
    private readonly names: { home: string; away: string },
  ) {}

  upsert(
    address: string,
    def: { marketId: number; stat: Stat; scope: Scope; threshold: number },
    status: MarketStatusName,
    resolvedMinute: number,
  ): BookMarket {
    let m = this.markets.get(address);
    if (!m) {
      m = {
        address,
        def,
        label: describeMarket(def, this.names.home, this.names.away),
        status,
        lmsr: new Lmsr(this.b),
        fair: 0.5,
        resolvedMinute,
      };
      this.markets.set(address, m);
      if (this.match) this.anchorOne(m, this.match);
    }
    m.status = status;
    m.resolvedMinute = resolvedMinute;
    return m;
  }

  count(m: BookMarket, s: MatchSnapshot): number {
    return countFor(s.home, s.away, m.def.stat, m.def.scope);
  }

  private anchorOne(m: BookMarket, s: MatchSnapshot): void {
    m.fair = fairValue({
      rates: this.rates,
      stat: m.def.stat,
      scope: m.def.scope,
      threshold: m.def.threshold,
      current: this.count(m, s),
      minute: this.minuteOf(s),
    });
    m.lmsr.anchor(m.fair);
  }

  /** Effective minute: the later of the on-chain minute and the oracle clock (90 at full time). */
  minuteOf(s: MatchSnapshot): number {
    if (s.status === 'fullTime') return 90;
    if (s.status !== 'live') return s.minute;
    return Math.max(s.minute, this.clock);
  }

  /**
   * Oracle clock tick: re-anchor every open market at the new minute (time decay),
   * so prices drift between events. Returns true if anything was re-priced.
   */
  tick(minute: number): boolean {
    if (minute <= this.clock) return false;
    const before = this.match ? this.minuteOf(this.match) : 0;
    this.clock = minute;
    if (!this.match || this.match.status !== 'live' || minute <= before) return false;
    for (const m of this.markets.values()) if (m.status === 'open') this.anchorOne(m, this.match);
    return true;
  }

  /** Re-anchor every market to its fair value (called on each new match event). */
  sync(s: MatchSnapshot): boolean {
    const changed = s.lastSeq !== this.seq || s.status !== this.match?.status;
    this.match = s;
    if (!changed) return false;
    this.seq = s.lastSeq;
    for (const m of this.markets.values()) this.anchorOne(m, s);
    return true;
  }

  /** On-chain fill: move LMSR quantities. */
  applyFill(address: string, side: 'yes' | 'no', action: 'buy' | 'sell', shares: number): void {
    const m = this.markets.get(address);
    if (!m) return;
    m.lmsr.apply(side, action === 'buy' ? shares : -shares);
  }

  view(m: BookMarket) {
    const resolved = m.status !== 'open';
    const yes = resolved ? (m.status === 'resolvedYes' ? 1 : 0) : clampPrice(m.lmsr.price('yes'));
    return {
      market: m.address,
      marketId: m.def.marketId,
      label: m.label,
      stat: m.def.stat,
      scope: m.def.scope,
      threshold: m.def.threshold,
      status: m.status,
      resolvedMinute: resolved ? m.resolvedMinute : null,
      count: this.match ? this.count(m, this.match) : 0,
      fairValue: Number(m.fair.toFixed(4)),
      yesPrice: Number(yes.toFixed(4)),
      noPrice: Number((1 - yes).toFixed(4)),
    };
  }

  snapshot() {
    return {
      seq: this.seq,
      minute: this.match ? this.minuteOf(this.match) : 0,
      status: this.match?.status ?? 'scheduled',
      counts: this.match ? { home: this.match.home, away: this.match.away } : null,
      markets: [...this.markets.values()]
        .sort((a, b) => a.def.marketId - b.def.marketId)
        .map((m) => this.view(m)),
    };
  }
}
