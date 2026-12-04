import { envConnection, onchainMatchId } from '@possession/shared/client';
import { Broadcaster } from './broadcast.js';
import { loadKey, parseConfig } from './config.js';
import { runOracle } from './oracle.js';
import { OracleSigner } from './signer.js';
import { ReplaySource } from './sources/replay.js';
import { ChainSubmitter } from './submitter.js';
import { Ticker } from './ticker.js';

export type { EventSource, SourceItem } from './sources/types.js';

async function main() {
  const cfg = parseConfig(process.argv.slice(2));
  const oracleKey = loadKey('oracle');
  if (!oracleKey) throw new Error('Missing .keys/oracle.json. Run "pnpm setup:devnet" first.');

  const source = ReplaySource.fromFile(cfg.replayPath, {
    speed: cfg.speed,
    fromMinute: cfg.fromMinute,
  });
  const label = cfg.runId ? `${source.info.matchId}#${cfg.runId}` : source.info.matchId;
  const matchId = onchainMatchId(source.info.matchId, cfg.runId);
  const chain = new ChainSubmitter(envConnection(console.log), oracleKey, matchId);
  const broadcaster = new Broadcaster(cfg.wsPort);
  await broadcaster.ready();

  console.log('oracle ready');
  console.log(`  match      ${label}  (${source.info.home} vs ${source.info.away})`);
  console.log(`  state      ${chain.matchState.toBase58()}`);
  console.log(`  oracle     ${oracleKey.publicKey.toBase58()}`);
  console.log(`  rpc        ${cfg.rpcUrl}`);
  console.log(`  speed      ${cfg.speed}x from ${cfg.fromMinute}'`);
  console.log(`  websocket  ws://localhost:${cfg.wsPort}`);

  const abort = new AbortController();
  process.once('SIGINT', () => abort.abort());
  process.once('SIGTERM', () => abort.abort());

  if (cfg.startDelaySec > 0) {
    console.log(`kickoff in ${cfg.startDelaySec}s`);
    await new Promise((r) => setTimeout(r, cfg.startDelaySec * 1000));
  }

  // Match clock: one `tick` per match minute so clients and the house bot can decay prices between events.
  const ticker = new Ticker({
    speed: cfg.speed,
    fromMinute: cfg.fromMinute,
    until: 90,
    onTick: (minute) => broadcaster.send({ type: 'tick', minute }),
  });
  ticker.begin();

  try {
    const final = await runOracle({
      source,
      signer: new OracleSigner(oracleKey),
      chain,
      broadcaster,
      house: loadKey('house'),
      initMatch: cfg.initMatch,
      signal: abort.signal,
    });
    console.log(
      `done: ${final.status}, last_seq ${final.lastSeq}, ${source.info.home} ${final.home.goals}–${final.away.goals} ${source.info.away}`,
    );
  } finally {
    ticker.stop();
    await broadcaster.close();
  }
}

// A stray RPC rejection (e.g. a 429 inside web3.js confirmation polling) must not kill a live match.
process.on('unhandledRejection', (err) => {
  console.error(`warn: unhandled rejection: ${String(err).split('\n')[0]}`);
});

main().catch((err) => {
  console.error(String(err));
  process.exit(1);
});
