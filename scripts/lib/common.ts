import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as loadDotenv } from 'dotenv';
import { type Connection, Keypair, LAMPORTS_PER_SOL, PublicKey } from '@solana/web3.js';
import { envConnection, keypairFromSecret } from '@possession/shared/client';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const KEYS_DIR = resolve(ROOT, '.keys');
export const ENV_PATH = resolve(ROOT, '.env');
export const USDC_DECIMALS = 6;
export const KEY_NAMES = ['oracle', 'house', 'test-user', 'quoter'] as const;
/** test-user-2 is only used by squad scripts / e2e (leaderboard), so setup:devnet skips it. */
export type KeyName = (typeof KEY_NAMES)[number] | 'test-user-2';

loadDotenv({ path: ENV_PATH });

export function rpcUrl(): string {
  return process.env.RPC_URL || 'https://api.devnet.solana.com';
}

export function connection(): Connection {
  return envConnection();
}

/** Runtime state dir (data/ locally, a mounted volume on hosted deploys). */
export const DATA_DIR = resolve(ROOT, process.env.DATA_DIR ?? 'data');

export function keyPath(name: KeyName): string {
  return resolve(KEYS_DIR, `${name}.json`);
}

/** Load a keypair from .keys/, creating it if missing. */
export function loadOrCreateKeypair(name: KeyName): { keypair: Keypair; created: boolean } {
  const path = keyPath(name);
  if (existsSync(path)) {
    const secret = Uint8Array.from(JSON.parse(readFileSync(path, 'utf8')) as number[]);
    return { keypair: Keypair.fromSecretKey(secret), created: false };
  }
  mkdirSync(KEYS_DIR, { recursive: true });
  const keypair = Keypair.generate();
  writeFileSync(path, JSON.stringify(Array.from(keypair.secretKey)), { mode: 0o600 });
  return { keypair, created: true };
}

export function loadKeypair(name: KeyName): Keypair {
  const secret = process.env[`${name.toUpperCase().replace(/-/g, '_')}_SECRET_KEY`];
  if (secret) return keypairFromSecret(secret);
  if (!existsSync(keyPath(name))) {
    throw new Error(`Missing ${keyPath(name)}. Run "pnpm setup:devnet" first.`);
  }
  return loadOrCreateKeypair(name).keypair;
}

/** Set keys in .env, keeping every other line (and creating .env from .env.example if absent). */
export function updateEnv(values: Record<string, string>): void {
  const example = resolve(ROOT, '.env.example');
  let text = existsSync(ENV_PATH)
    ? readFileSync(ENV_PATH, 'utf8')
    : existsSync(example)
      ? readFileSync(example, 'utf8')
      : '';
  for (const [key, value] of Object.entries(values)) {
    const line = `${key}=${value}`;
    const re = new RegExp(`^${key}=.*$`, 'm');
    text = re.test(text) ? text.replace(re, line) : `${text.replace(/\n?$/, '\n')}${line}\n`;
    process.env[key] = value;
  }
  writeFileSync(ENV_PATH, text);
}

export function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`${key} is not set in .env`);
  return value;
}

export function envPubkey(key: string): PublicKey {
  return new PublicKey(requireEnv(key));
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function sol(lamports: number): string {
  return (lamports / LAMPORTS_PER_SOL).toFixed(3);
}

/** Integer token amount -> base units. */
export function toBaseUnits(amount: number): bigint {
  return BigInt(amount) * 10n ** BigInt(USDC_DECIMALS);
}

export function fromBaseUnits(amount: bigint): string {
  return (Number(amount) / 10 ** USDC_DECIMALS).toLocaleString('en-US');
}
