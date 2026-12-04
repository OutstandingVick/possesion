import { PublicKey } from '@solana/web3.js';
import { buildApi } from './api.js';
import { loadKey, parseConfig, type BotConfig } from './config.js';
import { Director, lastDemoRun } from './director.js';
import { OracleFeed } from './feed.js';
import { Funder } from './funder.js';
import { MatchRuntime } from './runtime.js';
import { PriceStream } from './stream.js';
import { SquadStore } from './store.js';
import { TxBuilder } from './txs.js';

async function main() {
  const base = parseConfig(process.argv.slice(2));
  const keys = { house: loadKey('house'), quoter: loadKey('quoter') };
  const mintRaw = process.env.USDC_MINT;
  if (!mintRaw) throw new Error('USDC_MINT missing from .env; run "pnpm setup:usdc"');
  const usdcMint = new PublicKey(mintRaw);
  const stream = new PriceStream(base.wsPort);
  const store = new SquadStore(base.dbPath);

  // In demo mode, serve the last director run unless --run was given.
  const startRun = base.runId ?? (base.demo ? lastDemoRun() : undefined);
  let rt = new MatchRuntime({ ...base, runId: startRun }, keys, stream, store);
  const loaded = await rt.start();

  /** Switch every route, stream and keeper to another run of the match. */
  const switchRun = async (runId: string) => {
    const cfg: BotConfig = { ...base, runId };
    const next = new MatchRuntime(cfg, keys, stream, store);
    await next.start();
    const prev = rt;
    rt = next;
    await prev.stop();
    console.log(`serving ${next.label} (${next.bot.book.markets.size} markets)`);
  };

  const director = base.demo
    ? new Director({
        matchName: base.matchName,
        speed: base.demoSpeed,
        preKickoffSec: base.demoPreKickoffSec,
        onRun: switchRun,
      })
    : undefined;
  if (director && startRun) {
    const st = rt.bot.book.match?.status;
    director.adopt(
      startRun,
      st === 'live' ? 'live' : st === 'fullTime' ? 'fullTime' : 'idle',
      rt.bot.book.match?.minute ?? 0,
    );
  }

  const feed = new OracleFeed(base.oracleWs, (msg) => {
    director?.onOracle(msg);
    // Relay oracle events / ticks to app clients so they need only this one socket.
    stream.broadcast({ ...msg, source: 'oracle' });
    if (msg.type === 'tick') {
      if (typeof msg.minute === 'number') rt.bot.tick(msg.minute);
      return;
    }
    void rt.bot.refresh(msg.event?.seq ?? 0);
  });
  feed.start();
  // Safety net: pick up new markets / missed events.
  const timer = setInterval(() => void rt.bot.refresh(), 5_000);

  const api = buildApi({
    rt: () => rt,
    txs: new TxBuilder(() => rt, usdcMint),
    director,
    funder: base.demo ? new Funder(rt.chain.connection, keys.house, usdcMint) : undefined,
    info: () => ({
      usdcMint: usdcMint.toBase58(),
      rpcUrl: base.rpcUrl,
      demo: base.demo,
      speed: base.demoSpeed,
    }),
  });
  await api.listen({ port: base.httpPort, host: process.env.BIND_HOST ?? '127.0.0.1' });

  console.log('house-bot ready');
  console.log(`  match    ${rt.label}  (${base.home} vs ${base.away})`);
  console.log(`  markets  ${rt.bot.book.markets.size}  b=${base.b} spread=${base.spread * 100}%`);
  console.log(`  quoter   ${keys.quoter.publicKey.toBase58()}`);
  console.log(
    `  http     http://localhost:${base.httpPort}  (GET /markets, POST /quote, POST /squad-quote, GET /squads/:pk, GET /leaderboard, POST /tx/*)`,
  );
  if (director) {
    console.log(
      `  demo     POST /demo/fund, POST /demo/match (fresh run at ${base.demoSpeed}x, ${base.demoPreKickoffSec}s pre-kickoff)`,
    );
  }
  console.log(`  squads   ${loaded} loaded, db ${base.dbPath}`);
  console.log(`  prices   ws://localhost:${base.wsPort}  (channel squad:<pubkey> for squads)`);

  const shutdown = async () => {
    clearInterval(timer);
    feed.close();
    director?.close();
    await rt.stop();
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
