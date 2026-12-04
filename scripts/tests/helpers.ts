import { readFileSync } from 'node:fs';
import { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey } from '@solana/web3.js';

export const BPF_LOADER_UPGRADEABLE = new PublicKey('BPFLoaderUpgradeab1e11111111111111111111111');

export function localConnection(): Connection {
  const url = process.env.RPC_URL;
  if (!url || !/127\.0\.0\.1|localhost/.test(url)) {
    throw new Error('Program tests only run against a local validator: use "pnpm test:program".');
  }
  return new Connection(url, 'confirmed');
}

export function upgradeAuthority(): Keypair {
  const path = process.env.UPGRADE_AUTHORITY_KEYPAIR;
  if (!path) throw new Error('UPGRADE_AUTHORITY_KEYPAIR not set');
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(path, 'utf8')) as number[]));
}

export async function fund(conn: Connection, ...keys: PublicKey[]): Promise<void> {
  for (const key of keys) {
    const sig = await conn.requestAirdrop(key, 10 * LAMPORTS_PER_SOL);
    await conn.confirmTransaction({ signature: sig, ...(await conn.getLatestBlockhash()) });
  }
}

/** Assert that `fn` rejects and the error text or program logs contain `pattern`. */
export async function expectReject(fn: () => Promise<unknown>, pattern: RegExp): Promise<string> {
  try {
    await fn();
  } catch (err) {
    const e = err as { logs?: string[]; transactionLogs?: string[] };
    const text = [String(err), ...(e.logs ?? []), ...(e.transactionLogs ?? [])].join('\n');
    if (!pattern.test(text)) throw new Error(`Rejected, but not with ${pattern}:\n${text}`);
    return text;
  }
  throw new Error(`Expected rejection matching ${pattern}, but the transaction succeeded`);
}
