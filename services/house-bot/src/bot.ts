import type { Keypair } from '@solana/web3.js';
import { PublicKey } from '@solana/web3.js';
import { type QuoteFields, type Side, type TradeAction } from '@possession/shared';
import { quoteVerifyIx, signQuote } from '@possession/shared/client';
import { Book } from './book.js';
import type { HouseChain } from './chain.js';
import type { BotConfig } from './config.js';
import { priceTrade } from './pricing.js';

export interface QuoteRequest {
  market: string | number;
  owner: string;
  side: Side;
  action: TradeAction;
  shares?: number;
  usdc?: number;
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
    const ix = quoteVerifyIx(signed);
    return {
      quote: {
        market: m.address,
        marketId: m.def.marketId,
        owner: owner.toBase58(),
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
}
