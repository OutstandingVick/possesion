import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { config as loadDotenv } from 'dotenv';
import { Keypair } from '@solana/web3.js';
import { keypairFromSecret } from '@possession/shared/client';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
loadDotenv({ path: resolve(ROOT, '.env'), quiet: true });

export interface OracleConfig {
  replayPath: string;
  speed: number;
  fromMinute: number;
  runId?: string;
  wsPort: number;
  rpcUrl: string;
  initMatch: boolean;
  startDelaySec: number;
}

const USAGE = `Usage: pnpm oracle --match <replay> [--speed 20] [--from-minute 0] [--run <id>] [--ws-port 8787] [--no-init]
  --match        replay name in data/replays (e.g. liv-mun-2026-11-22) or a path to a JSON file
  --speed        playback multiplier (10 = 90-minute match in 9 minutes)
  --from-minute  start the clock here; earlier events are sent immediately
  --run          suffix for the on-chain match id, to replay the same match again
  --no-init      do not create the MatchState with the house key if it is missing
  --start-delay  seconds to wait before kickoff (lets the app / house bot connect)`;

function resolveReplay(match: string): string {
  const candidates = [
    match,
    resolve(ROOT, 'data/replays', match),
    resolve(ROOT, 'data/replays', `${match}.json`),
  ];
  const found = candidates.find((p) => existsSync(p) && p.endsWith('.json'));
  if (!found) throw new Error(`Replay "${match}" not found in data/replays`);
  return found;
}

function positive(name: string, raw: string, min: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < min) throw new Error(`--${name} must be a number >= ${min}`);
  return n;
}

export function parseConfig(argv: string[]): OracleConfig {
  const { values } = parseArgs({
    args: argv.filter((a) => a !== '--'),
    options: {
      match: { type: 'string' },
      speed: { type: 'string', default: '1' },
      'from-minute': { type: 'string', default: '0' },
      run: { type: 'string' },
      'ws-port': { type: 'string', default: process.env.ORACLE_WS_PORT ?? '8787' },
      'no-init': { type: 'boolean', default: false },
      'start-delay': { type: 'string', default: '0' },
      help: { type: 'boolean', default: false },
    },
  });
  if (values.help || !values.match) {
    console.log(USAGE);
    process.exit(values.help ? 0 : 1);
  }
  return {
    replayPath: resolveReplay(values.match),
    speed: positive('speed', values.speed, 0.01),
    fromMinute: positive('from-minute', values['from-minute'], 0),
    runId: values.run,
    wsPort: positive('ws-port', values['ws-port'], 1),
    rpcUrl: process.env.RPC_URL || 'https://api.devnet.solana.com',
    initMatch: !values['no-init'],
    startDelaySec: positive('start-delay', values['start-delay'], 0),
  };
}

export function loadKey(name: 'oracle' | 'house'): Keypair | undefined {
  const secret = process.env[`${name.toUpperCase()}_SECRET_KEY`];
  if (secret) return keypairFromSecret(secret);
  const path = resolve(ROOT, '.keys', `${name}.json`);
  if (!existsSync(path)) return undefined;
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(path, 'utf8')) as number[]));
}
