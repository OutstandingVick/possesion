import { Connection } from '@solana/web3.js';
import { buildApi } from './api.js';
import { HouseBot } from './bot.js';
import { HouseChain } from './chain.js';
import { loadKey, parseConfig } from './config.js';
import { OracleFeed } from './feed.js';
import { PriceStream } from './stream.js';
import { SquadTracker } from './squads.js';
import { SquadStore } from './store.js';

async function main() {
  const cfg = parseConfig(process.argv.slice(2));
  const house = loadKey('house');
  const quoter = loadKey('quoter');
  const chain = new HouseChain(
    new Connection(cfg.rpcUrl, 'confirmed'),
    house,
    cfg.matchId,
    cfg.runId,
  );
  const stream = new PriceStream(cfg.wsPort);
  // Squads are revalued after every book update; the tracker needs the bot, so link it after.
  const tracker: { current?: SquadTracker } = {};
  const bot = new HouseBot(cfg, chain, quoter, (snap) => {
    stream.publish({ type: 'prices', match: cfg.matchId, ...snap });
    tracker.current?.publishAll();
  });
  const store = new SquadStore(cfg.dbPath);
  const squads = new SquadTracker(bot, chain, store, (ch, payload) =>
    stream.publishTo(ch, payload),
  );
  tracker.current = squads;

  await bot.refresh();
  const loaded = await squads.load();
  chain.onSquadEvents((ev) => {
    squads.onEvent(ev).catch((err) => console.log(`squad event failed: ${String(err)}`));
  });
  chain.onFills((fill) => {
    console.log(
      `fill #${bot.book.markets.get(fill.market)?.def.marketId ?? '?'} ${fill.action} ${fill.shares.toFixed(2)} ${fill.side} for ${fill.usdc.toFixed(2)} pUSDC`,
    );
    bot.applyFill(fill);
  });
  const feed = new OracleFeed(cfg.oracleWs, (msg) => {
    void bot.refresh(msg.event?.seq ?? 0);
  });
  feed.start();
  // Safety net: pick up new markets / missed events.
  const timer = setInterval(() => void bot.refresh(), 5_000);

  const api = buildApi(bot, squads);
  await api.listen({ port: cfg.httpPort, host: process.env.BIND_HOST ?? '127.0.0.1' });

  console.log('house-bot ready');
  console.log(
    `  match    ${cfg.matchId}${cfg.runId ? `#${cfg.runId}` : ''}  (${cfg.home} vs ${cfg.away})`,
  );
  console.log(`  markets  ${bot.book.markets.size}  b=${cfg.b} spread=${cfg.spread * 100}%`);
  console.log(`  quoter   ${quoter.publicKey.toBase58()}`);
  console.log(
    `  http     http://localhost:${cfg.httpPort}  (GET /markets, POST /quote, POST /squad-quote, GET /squads/:pk, GET /leaderboard)`,
  );
  console.log(`  squads   ${loaded} loaded, db ${cfg.dbPath}`);
  console.log(`  prices   ws://localhost:${cfg.wsPort}  (channel squad:<pubkey> for squads)`);

  const shutdown = async () => {
    clearInterval(timer);
    feed.close();
    await api.close();
    await stream.close();
    store.close();
    process.exit(0);
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error(String(err));
  process.exit(1);
});
