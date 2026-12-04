// data/alts.json: lookup table address per match label (match id, or match#run).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { PublicKey } from '@solana/web3.js';
import { DATA_DIR } from './common.js';
import type { MatchRef } from './match.js';

export const ALTS_PATH = resolve(DATA_DIR, 'alts.json');

type AltFile = Record<string, { address: string; cluster: string; updatedAt: string }>;

function read(): AltFile {
  return existsSync(ALTS_PATH) ? (JSON.parse(readFileSync(ALTS_PATH, 'utf8')) as AltFile) : {};
}

export function storedAlt(ref: MatchRef): PublicKey | undefined {
  const entry = read()[ref.label];
  return entry ? new PublicKey(entry.address) : undefined;
}

export function storeAlt(ref: MatchRef, address: PublicKey, cluster: string): void {
  const all = read();
  all[ref.label] = { address: address.toBase58(), cluster, updatedAt: new Date().toISOString() };
  mkdirSync(dirname(ALTS_PATH), { recursive: true });
  writeFileSync(ALTS_PATH, `${JSON.stringify(all, null, 2)}\n`);
}
