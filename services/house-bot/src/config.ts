import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { config as loadDotenv } from 'dotenv';
import { Keypair } from '@solana/web3.js';
import { keypairFromSecret } from '@possession/shared/client';
import { loadReplay } from '@possession/shared/replay';
import type { Rates } from './poisson.js';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
loadDotenv({ path: resolve(ROOT, '.env'), quiet: true });
/** Runtime state (SQLite, lookup tables, last demo run). A mounted volume on hosted deploys. */
export const DATA_DIR = resolve(ROOT, process.env.DATA_DIR ?? 'data');

export interface BotConfig {
  matchName: string;
  matchId: string;
  runId?: string;
  home: string;
  away: string;
  b: number;
  spread: number;
  quoteTtlSec: number;
  httpPort: number;
  wsPort: number;
  oracleWs: string;
  rpcUrl: string;
  rates: Rates;
  dbPath: string;
  /** Enable /demo/fund and /demo/match (director mode). */
  demo: boolean;
  demoSpeed: number;
  demoPreKickoffSec: number;
  /** Squads can be built until this match minute. */
  demoJoinCutoff: number;
}

const USAGE = `Usage: pnpm housebot --match <replay> [--run <id>] [--b 200] [--spread 0.02]
  --match    replay name in data/replays (sets match id and team names)
  --run      same run id the oracle uses
  --b        LMSR liquidity in pUSDC (default 200)
  --spread   fractional spread added to buys / taken from sells (default 0.02)
  --db       squad database (default data/possession.db)
  --demo     enable the demo faucet (/demo/fund) and director (/demo/match); serves the last demo run`;

export function parseConfig(argv: string[]): BotConfig {
  const { values } = parseArgs({
    args: argv.filter((a) => a !== '--'),
    options: {
      match: { type: 'string' },
      run: { type: 'string' },
      b: { type: 'string', default: process.env.HOUSE_LMSR_B ?? '200' },
      spread: { type: 'string', default: process.env.HOUSE_SPREAD ?? '0.02' },
      'quote-ttl': { type: 'string', default: '15' },
      port: { type: 'string', default: process.env.HOUSE_HTTP_PORT ?? process.env.PORT ?? '8788' },
      // 0 disables the standalone listener (hosted: use /ws on the HTTP port)
      'ws-port': { type: 'string', default: process.env.HOUSE_WS_PORT ?? '8789' },
      'oracle-ws': {
        type: 'string',
        default: `ws://127.0.0.1:${process.env.ORACLE_WS_PORT ?? '8787'}`,
      },
      db: { type: 'string', default: process.env.HOUSE_DB ?? resolve(DATA_DIR, 'possession.db') },
      demo: { type: 'boolean', default: process.env.DEMO_MODE === '1' },
      help: { type: 'boolean', default: false },
    },
  });
  if (values.help || !values.match) {
    console.log(USAGE);
    process.exit(values.help ? 0 : 1);
  }
  const path = resolve(ROOT, 'data/replays', `${values.match}.json`);
  if (!existsSync(path)) throw new Error(`Replay "${values.match}" not found in data/replays`);
  const replay = loadReplay(path);
  const num = (name: string, raw: string, ok: (n: number) => boolean) => {
    const n = Number(raw);
    if (!Number.isFinite(n) || !ok(n)) throw new Error(`invalid --${name} ${raw}`);
    return n;
  };
  return {
    matchName: values.match,
    matchId: replay.matchId,
    runId: values.run,
    home: replay.home,
    away: replay.away,
    b: num('b', values.b, (n) => n > 0),
    spread: num('spread', values.spread, (n) => n >= 0 && n < 0.5),
    quoteTtlSec: num('quote-ttl', values['quote-ttl'], (n) => n > 0),
    httpPort: num('port', values.port, (n) => n > 0),
    wsPort: num('ws-port', values['ws-port'], (n) => n >= 0),
    oracleWs: values['oracle-ws'],
    rpcUrl: process.env.RPC_URL || 'https://api.devnet.solana.com',
    rates: loadRates(),
    dbPath: values.db === ':memory:' ? values.db : resolve(ROOT, values.db),
    demo: values.demo,
    demoSpeed: num('DEMO_SPEED', process.env.DEMO_SPEED ?? '25', (n) => n > 0),
    // Late joiners can build a squad until this match minute (30' ≈ 72s at 25x).
    demoJoinCutoff: num(
      'DEMO_JOIN_CUTOFF',
      process.env.DEMO_JOIN_CUTOFF ?? '30',
      (n) => n > 0 && n < 90,
    ),
    demoPreKickoffSec: num(
      'DEMO_PREKICKOFF_SEC',
      process.env.DEMO_PREKICKOFF_SEC ?? '30',
      (n) => n >= 0,
    ),
  };
}

export function loadRates(): Rates {
  const raw = JSON.parse(
    readFileSync(resolve(ROOT, 'services/house-bot/config/rates.json'), 'utf8'),
  );
  delete raw._comment;
  return raw as Rates;
}

export function loadKey(name: 'house' | 'quoter'): Keypair {
  const secret = process.env[`${name.toUpperCase()}_SECRET_KEY`];
  if (secret) return keypairFromSecret(secret);
  const path = resolve(ROOT, '.keys', `${name}.json`);
  if (!existsSync(path)) throw new Error(`Missing ${path}. Run "pnpm setup:devnet".`);
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(path, 'utf8')) as number[]));
}
