/** Everything bound to one on-chain match run: chain client, LMSR bot, squad tracker. Swappable at runtime. */
import type { Keypair } from '@solana/web3.js';
import { envConnection } from '@possession/shared/client';
import { HouseBot } from './bot.js';
import { HouseChain } from './chain.js';
import type { BotConfig } from './config.js';
import type { PriceStream } from './stream.js';
import { SquadTracker } from './squads.js';
import type { SquadStore } from './store.js';

export class MatchRuntime {
  readonly chain: HouseChain;
  readonly bot: HouseBot;
  readonly squads: SquadTracker;
  private subs: number[] = [];
  private stopped = false;

  constructor(
    readonly cfg: BotConfig,
    keys: { house: Keypair; quoter: Keypair },
    stream: PriceStream,
    store: SquadStore,
    private readonly log: (msg: string) => void = console.log,
  ) {
    this.chain = new HouseChain(
      envConnection(log),
      keys.house,
      cfg.matchId,
      cfg.runId,
    );
    // Squads are revalued after every book update; the tracker needs the bot, so link it after.
    const tracker: { current?: SquadTracker } = {};
    this.bot = new HouseBot(
      cfg,
      this.chain,
      keys.quoter,
      (snap) => {
        if (this.stopped) return;
        stream.publish({ type: 'prices', match: cfg.matchId, run: cfg.runId ?? null, ...snap });
        tracker.current?.publishAll();
      },
      log,
    );
    this.squads = new SquadTracker(this.bot, this.chain, store, (ch, payload) => {
      if (!this.stopped) stream.publishTo(ch, payload);
    });
    tracker.current = this.squads;
  }

  get label(): string {
    return this.cfg.runId ? `${this.cfg.matchId}#${this.cfg.runId}` : this.cfg.matchId;
  }

  /** Sync the book, load squads, and start streaming program events. Returns squads loaded. */
  async start(): Promise<number> {
    await this.bot.refresh();
    const loaded = await this.squads.load();
    this.subs.push(
      this.chain.onSquadEvents((ev) => {
        this.squads.onEvent(ev).catch((err) => this.log(`squad event failed: ${String(err)}`));
      }),
      this.chain.onFills((fill) => {
        this.log(
          `fill #${this.bot.book.markets.get(fill.market)?.def.marketId ?? '?'} ${fill.action} ${fill.shares.toFixed(2)} ${fill.side} for ${fill.usdc.toFixed(2)} pUSDC`,
        );
        this.bot.applyFill(fill);
      }),
    );
    return loaded;
  }

  async stop(): Promise<void> {
    this.stopped = true;
    for (const id of this.subs) {
      await this.chain.connection.removeOnLogsListener(id).catch(() => {});
    }
    this.subs = [];
  }
}
