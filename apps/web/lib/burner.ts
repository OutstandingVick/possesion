/** Demo burner wallet: a Keypair kept in localStorage (devnet only). */
import { Keypair, type VersionedTransaction } from '@solana/web3.js';

const KEY = 'possession:burner';

export function loadBurner(): Keypair | null {
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem(KEY);
  if (!raw) return null;
  try {
    return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw) as number[]));
  } catch {
    return null;
  }
}

export function createBurner(): Keypair {
  const existing = loadBurner();
  if (existing) return existing;
  const kp = Keypair.generate();
  window.localStorage.setItem(KEY, JSON.stringify(Array.from(kp.secretKey)));
  return kp;
}

export function forgetBurner(): void {
  window.localStorage.removeItem(KEY);
}

export async function burnerSign(tx: VersionedTransaction): Promise<VersionedTransaction> {
  const kp = loadBurner();
  if (!kp) throw new Error('No demo wallet');
  tx.sign([kp]);
  return tx;
}
