import type { Keypair } from '@solana/web3.js';
import { PublicKey } from '@solana/web3.js';
import {
  type CashoutQuoteFields,
  MAX_SQUAD_LEGS,
  type QuoteFields,
  type Side,
  type SquadQuoteFields,
  type TradeAction,
} from '@possession/shared';
import {
  quoteVerifyIx,
  signCashoutQuote,
  signQuote,
  signSquadQuote,
  squadPda,
  squadVerifyIx,
} from '@possession/shared/client';
import type { Lmsr } from './lmsr.js';
import { Book } from './book.js';
import type { HouseChain } from './chain.js';
import type { BotConfig } from './config.js';
import { priceTrade } from './pricing.js';
import { type CashoutLegIn, priceCashout, sumUsdc } from './cashout.js';

export interface QuoteRequest {
  market: string | number;
  owner: string;
  side: Side;
  action: TradeAction;
  shares?: number;
  usdc?: number;
}

export interface SquadQuoteRequest {
  owner: string;
  squad_id?: number;
  squadId?: number;
  legs: { market: string | number; side: Side; usdc: number }[];
}

export interface CashoutQuoteRequest {
  owner: string;
  squad: string;
}

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Market maker: keeps the LMSR book in sync with the chain, signs quotes and resolves markets. */
export class HouseBot {
  readonly book: Book;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    readonly cfg: BotConfig,
    readonly chain: HouseChain,
    private readonly quoter: Keypair,
    private readonly onUpdate: (snapshot: ReturnType<Book['snapshot']>) => void = () => {},
    private readonly log: (msg: string) => void = console.log,
  ) {
    this.book = new Book(cfg.rates, cfg.b, { home: cfg.home, away: cfg.away });
  }

  /** Serialise refreshes so the book never sees state out of order. */
  refresh(minSeq = 0): Promise<void> {
    const run = this.queue.then(() => this.doRefresh(minSeq));
    this.queue = run.catch(() => {});
    return run;
  }

  private async doRefresh(minSeq: number): Promise<void> {
    let match = await this.chain.fetchMatch();
    // The oracle broadcasts after confirmation; the RPC may lag a moment behind.
    for (let i = 0; i < 10 && match && match.lastSeq < minSeq; i++) {
      await sleep(500);
      match = await this.chain.fetchMatch();
    }
    if (!match) return;
    for (const m of await this.chain.fetchMarkets()) {
      this.book.upsert(m.address.toBase58(), m, m.status, m.resolvedMinute);
    }
    const changed = this.book.sync(match);
    await this.resolveDue();
    if (changed)
      this.log(`book synced at seq ${match.lastSeq} (${match.minute}', ${match.status})`);
    this.onUpdate(this.book.snapshot());
  }

  /** Keeper: resolve YES as soon as a threshold is hit, NO at full time. */
  private async resolveDue(): Promise<void> {
    const match = this.book.match;
    if (!match) return;
    for (const m of this.book.markets.values()) {
      if (m.status !== 'open') continue;
      const hit = this.book.count(m, match) >= m.def.threshold;
      if (!hit && match.status !== 'fullTime') continue;
      try {
        const sig = await this.chain.resolve(new PublicKey(m.address));
        m.status = hit ? 'resolvedYes' : 'resolvedNo';
        m.resolvedMinute = match.minute;
        this.log(
          `resolved #${m.def.marketId} ${m.label}: ${m.status} at ${match.minute}' (${sig})`,
        );
      } catch (err) {
        this.log(`resolve #${m.def.marketId} failed: ${String(err).split('\n')[0]}`);
      }
    }
  }

  /** Oracle clock tick: decay prices and push updates. */
  tick(minute: number): void {
    if (this.book.tick(minute)) this.onUpdate(this.book.snapshot());
  }

  applyFill(fill: { market: string; side: Side; action: TradeAction; shares: number }): void {
    this.book.applyFill(fill.market, fill.side, fill.action, fill.shares);
    this.onUpdate(this.book.snapshot());
  }

  findMarket(ref: string | number) {
    const all = [...this.book.markets.values()];
    const m =
      typeof ref === 'number' || /^\d+$/.test(ref)
        ? all.find((x) => x.def.marketId === Number(ref))
        : all.find((x) => x.address === ref);
    if (!m) throw new HttpError(404, `unknown market ${ref}`);
    return m;
  }

  /** Price a trade on the LMSR (incl. spread) at the current on-chain seq and sign it. */
  async quote(req: QuoteRequest) {
    const { fields, signed, m, priced } = await this.signTrade(req);
    const ix = quoteVerifyIx(signed);
    return {
      quote: {
        market: m.address,
        marketId: m.def.marketId,
        owner: new PublicKey(fields.owner).toBase58(),
        side: fields.side,
        action: fields.action,
        shares: fields.shares.toString(),
        usdcAmount: fields.usdcAmount.toString(),
        matchLastSeq: fields.matchLastSeq,
        expiresAt: fields.expiresAt.toString(),
        nonce: fields.nonce.toString(),
      },
      price: { avg: Number(priced.avgPrice.toFixed(6)), marginalYes: this.book.view(m).yesPrice },
      signer: this.quoter.publicKey.toBase58(),
      message: Buffer.from(signed.message).toString('base64'),
      signature: Buffer.from(signed.signature).toString('base64'),
      ed25519Ix: {
        programId: ix.programId.toBase58(),
        data: Buffer.from(ix.data).toString('base64'),
      },
    };
  }

  /** Price and sign a single-market trade; returns the raw quote fields. */
  async signTrade(req: QuoteRequest) {
    if (req.side !== 'yes' && req.side !== 'no') throw new HttpError(400, 'side must be yes|no');
    if (req.action !== 'buy' && req.action !== 'sell')
      throw new HttpError(400, 'action must be buy|sell');
    let owner: PublicKey;
    try {
      owner = new PublicKey(req.owner);
    } catch {
      throw new HttpError(400, 'invalid owner');
    }

    // Price against the latest on-chain state; the quote is bound to that seq.
    await this.refresh();
    const match = this.book.match;
    if (!match || match.status !== 'live') throw new HttpError(409, 'match is not live');
    const m = this.findMarket(req.market);
    if (m.status !== 'open') throw new HttpError(409, `market ${m.def.marketId} is ${m.status}`);

    let priced;
    try {
      priced = priceTrade(m.lmsr, req, this.cfg.spread);
    } catch (err) {
      throw new HttpError(400, (err as Error).message);
    }
    const marketKey = new PublicKey(m.address);
    const fields: QuoteFields = {
      market: marketKey.toBytes(),
      owner: owner.toBytes(),
      side: req.side,
      action: req.action,
      shares: priced.shares,
      usdcAmount: priced.usdcAmount,
      matchLastSeq: match.lastSeq,
      expiresAt: BigInt(Math.floor(Date.now() / 1000) + this.cfg.quoteTtlSec),
      nonce: await this.chain.nextNonce(marketKey, owner),
    };
    const signed = signQuote(this.quoter, fields);
    return { fields, signed, m, priced };
  }

  /** Mid price of `side` for a market (resolved markets are 1/0). */
  mid(address: string, side: Side): number {
    const m = this.book.markets.get(address);
    if (!m) return 0;
    const yes = this.book.view(m).yesPrice;
    return side === 'yes' ? yes : 1 - yes;
  }

  /** What a full sell quote would pay right now (0 if unsellable). */
  sellValue(address: string, side: Side, shares: number): number {
    const m = this.book.markets.get(address);
    if (!m || m.status !== 'open' || shares <= 0) return 0;
    try {
      return (
        Number(priceTrade(m.lmsr, { side, action: 'sell', shares }, this.cfg.spread).usdcAmount) /
        1e6
      );
    } catch {
      return 0;
    }
  }

  /**
   * Price every leg on the LMSR, applying each leg's impact before pricing the next
   * (so two legs on one market see each other), and sign one SquadQuote.
   */
  async squadQuote(req: SquadQuoteRequest) {
    const { fields, signed, priced, squad } = await this.signSquad(req);
    const ix = squadVerifyIx(signed);
    return {
      squad: squad.toBase58(),
      quote: {
        owner: new PublicKey(fields.owner).toBase58(),
        matchState: this.chain.matchState.toBase58(),
        squadId: fields.squadId,
        legs: priced.map((l) => ({
          market: l.market,
          marketId: l.marketId,
          side: l.side,
          shares: l.shares,
          usdcAmount: l.usdcAmount,
        })),
        totalUsdc: fields.totalUsdc.toString(),
        matchLastSeq: fields.matchLastSeq,
        expiresAt: fields.expiresAt.toString(),
        nonce: fields.nonce.toString(),
      },
      prices: priced.map((l) => ({ marketId: l.marketId, side: l.side, avg: l.avg })),
      signer: this.quoter.publicKey.toBase58(),
      message: Buffer.from(signed.message).toString('base64'),
      signature: Buffer.from(signed.signature).toString('base64'),
      ed25519Ix: {
        programId: ix.programId.toBase58(),
        data: Buffer.from(ix.data).toString('base64'),
      },
    };
  }

  /** Price every leg and sign one SquadQuote; returns the raw fields. */
  async signSquad(req: SquadQuoteRequest) {
    let owner: PublicKey;
    try {
      owner = new PublicKey(req.owner);
    } catch {
      throw new HttpError(400, 'invalid owner');
    }
    const squadId = Number(req.squad_id ?? req.squadId);
    if (!Number.isInteger(squadId) || squadId < 0 || squadId > 0xffffffff) {
      throw new HttpError(400, 'squad_id must be a u32');
    }
    const legsIn = Array.isArray(req.legs) ? req.legs : [];
    if (legsIn.length < 1 || legsIn.length > MAX_SQUAD_LEGS)
      throw new HttpError(400, 'a slip needs 1-5 legs');

    await this.refresh();
    const match = this.book.match;
    if (!match || match.status !== 'live') throw new HttpError(409, 'match is not live');

    const books = new Map<string, Lmsr>();
    const seen = new Set<string>();
    const legs: SquadQuoteFields['legs'] = [];
    const priced: {
      market: string;
      marketId: number;
      side: Side;
      shares: string;
      usdcAmount: string;
      avg: number;
    }[] = [];
    for (const leg of legsIn) {
      if (leg.side !== 'yes' && leg.side !== 'no') throw new HttpError(400, 'side must be yes|no');
      if (!(Number(leg.usdc) > 0)) throw new HttpError(400, 'leg usdc must be > 0');
      const m = this.findMarket(leg.market);
      if (m.status !== 'open') throw new HttpError(409, `market ${m.def.marketId} is ${m.status}`);
      const key = `${m.address}:${leg.side}`;
      if (seen.has(key)) throw new HttpError(400, `duplicate leg ${m.def.marketId} ${leg.side}`);
      seen.add(key);
      const lmsr = books.get(m.address) ?? m.lmsr.clone();
      books.set(m.address, lmsr);
      let p;
      try {
        p = priceTrade(
          lmsr,
          { side: leg.side, action: 'buy', usdc: Number(leg.usdc) },
          this.cfg.spread,
        );
      } catch (err) {
        throw new HttpError(400, `market ${m.def.marketId}: ${(err as Error).message}`);
      }
      lmsr.apply(leg.side, Number(p.shares) / 1e6);
      legs.push({
        market: new PublicKey(m.address).toBytes(),
        side: leg.side,
        shares: p.shares,
        usdcAmount: p.usdcAmount,
      });
      priced.push({
        market: m.address,
        marketId: m.def.marketId,
        side: leg.side,
        shares: p.shares.toString(),
        usdcAmount: p.usdcAmount.toString(),
        avg: Number(p.avgPrice.toFixed(6)),
      });
    }

    const fields: SquadQuoteFields = {
      owner: owner.toBytes(),
      matchState: this.chain.matchState.toBytes(),
      squadId,
      legs,
      totalUsdc: legs.reduce((s, l) => s + l.usdcAmount, 0n),
      matchLastSeq: match.lastSeq,
      expiresAt: BigInt(Math.floor(Date.now() / 1000) + this.cfg.quoteTtlSec),
      nonce: BigInt(Date.now()),
    };
    const signed = signSquadQuote(this.quoter, fields);
    const squad = squadPda(this.chain.program.programId, this.chain.matchState, owner, squadId);
    return { fields, signed, priced, squad };
  }

  /** Cash-out value per leg index for open legs, priced exactly like /cashout-quote. */
  cashoutValues(legs: CashoutLegIn[]): Map<number, number> {
    const priced = priceCashout(
      legs.filter((l) => this.book.markets.get(l.market)?.status === 'open'),
      (m) => this.book.markets.get(m)?.lmsr,
      this.cfg.spread,
    );
    return new Map(priced.map((l) => [l.legIndex, Number(l.usdcAmount) / 1e6]));
  }

  /**
   * Price every unsold pick whose market is still open as one full sell each (chained impact)
   * and sign one CashoutQuote. Resolved picks are left alone: winners pay at full time.
   */
  async signCashout(req: CashoutQuoteRequest) {
    let owner: PublicKey;
    let squad: PublicKey;
    try {
      owner = new PublicKey(req.owner);
      squad = new PublicKey(req.squad);
    } catch {
      throw new HttpError(400, 'invalid owner or slip');
    }
    await this.refresh();
    const match = this.book.match;
    if (!match || match.status !== 'live') throw new HttpError(409, 'match is not live');
    const s = await this.chain.program.account.squad.fetchNullable(squad);
    if (!s) throw new HttpError(404, 'unknown slip');
    if (!s.owner.equals(owner)) throw new HttpError(403, 'not your slip');
    if (Object.keys(s.status)[0] !== 'active') throw new HttpError(409, 'slip is already settled');

    const open: CashoutLegIn[] = [];
    s.legs.forEach((l, legIndex) => {
      const market = l.market.toBase58();
      if (l.sold || this.book.markets.get(market)?.status !== 'open') return;
      open.push({
        legIndex,
        market,
        side: l.side === 0 ? 'yes' : 'no',
        shares: Number(l.shares.toString()) / 1e6,
      });
    });
    const priced = priceCashout(open, (m) => this.book.markets.get(m)?.lmsr, this.cfg.spread);
    if (!priced.length)
      throw new HttpError(409, 'nothing to cash out: every remaining pick is sold or resolved');

    const fields: CashoutQuoteFields = {
      owner: owner.toBytes(),
      squad: squad.toBytes(),
      legs: priced.map((l) => ({
        legIndex: l.legIndex,
        market: new PublicKey(l.market).toBytes(),
        // the leg's exact on-chain share count, not a float round-trip
        shares: BigInt(s.legs[l.legIndex]!.shares.toString()),
        usdcAmount: l.usdcAmount,
      })),
      totalUsdc: sumUsdc(priced),
      matchLastSeq: match.lastSeq,
      expiresAt: BigInt(Math.floor(Date.now() / 1000) + this.cfg.quoteTtlSec),
      nonce: BigInt(Date.now()),
    };
    const signed = signCashoutQuote(this.quoter, fields);
    const breakdown = priced.map((l) => ({
      leg: l.legIndex,
      market: l.market,
      marketId: this.book.markets.get(l.market)?.def.marketId ?? null,
      side: l.side,
      shares: l.shares,
      usdc: Number(l.usdcAmount) / 1e6,
      avg: Number(l.avg.toFixed(6)),
    }));
    return { fields, signed, breakdown, matchState: s.matchState };
  }

  /** POST /cashout-quote: one signed CashoutQuote + ed25519 ix data + per-pick breakdown. */
  async cashoutQuote(req: CashoutQuoteRequest) {
    const { fields, signed, breakdown } = await this.signCashout(req);
    const ix = squadVerifyIx(signed);
    return {
      quote: {
        owner: new PublicKey(fields.owner).toBase58(),
        squad: new PublicKey(fields.squad).toBase58(),
        legs: fields.legs.map((l) => ({
          legIndex: l.legIndex,
          market: new PublicKey(l.market).toBase58(),
          shares: l.shares.toString(),
          usdcAmount: l.usdcAmount.toString(),
        })),
        totalUsdc: fields.totalUsdc.toString(),
        matchLastSeq: fields.matchLastSeq,
        expiresAt: fields.expiresAt.toString(),
        nonce: fields.nonce.toString(),
      },
      totalUsdc: Number(fields.totalUsdc) / 1e6,
      legs: breakdown,
      signer: this.quoter.publicKey.toBase58(),
      message: Buffer.from(signed.message).toString('base64'),
      signature: Buffer.from(signed.signature).toString('base64'),
      ed25519Ix: {
        programId: ix.programId.toBase58(),
        data: Buffer.from(ix.data).toString('base64'),
      },
    };
  }
}
