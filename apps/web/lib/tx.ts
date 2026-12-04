/** Sign a server-built v0 transaction with the active wallet and send it to devnet. */
import { Connection, PublicKey, VersionedTransaction } from '@solana/web3.js';
import type { TxResponse } from './api';
import { burnerSign } from './burner';
import { config } from './config';

export type SignFn = (tx: VersionedTransaction) => Promise<VersionedTransaction>;

/** Set by the wallet-adapter bridge when a real wallet is connected. */
let adapterSign: SignFn | null = null;
export const setAdapterSigner = (fn: SignFn | null) => {
  adapterSign = fn;
};

let conn: Connection | null = null;
export const connection = () => (conn ??= new Connection(config.rpcUrl, 'confirmed'));

const fromBase64 = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

export async function signAndSend(kind: 'burner' | 'wallet', res: TxResponse): Promise<string> {
  const tx = VersionedTransaction.deserialize(fromBase64(res.tx));
  const sign = kind === 'burner' ? burnerSign : adapterSign;
  if (!sign) throw new Error('Wallet not connected');
  const signed = await sign(tx);
  const c = connection();
  const signature = await c.sendRawTransaction(signed.serialize(), { maxRetries: 3 });
  const out = await c.confirmTransaction(
    { signature, blockhash: res.blockhash, lastValidBlockHeight: res.lastValidBlockHeight },
    'confirmed',
  );
  if (out.value.err) throw Object.assign(new Error('Transaction failed'), { signature });
  return signature;
}

/** Retry server quote + send on stale quotes / expired blockhashes. */
export async function withRetry<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  let last: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      last = err;
      const msg = String((err as Error)?.message ?? err);
      if (!/StaleQuote|0x17|expired|blockhash|block height|not live|Simulation failed/i.test(msg))
        throw err;
      await new Promise((r) => setTimeout(r, 600 * (i + 1)));
    }
  }
  throw last;
}

export async function balances(owner: string, mint?: string) {
  const c = connection();
  const pk = new PublicKey(owner);
  const sol = (await c.getBalance(pk)) / 1e9;
  let usdc = 0;
  if (mint) {
    const accs = await c.getParsedTokenAccountsByOwner(pk, { mint: new PublicKey(mint) });
    usdc = accs.value.reduce(
      (s, a) => s + Number(a.account.data.parsed.info.tokenAmount.uiAmount ?? 0),
      0,
    );
  }
  return { sol, usdc };
}

/** Friendly error text for toasts. */
export function errorText(err: unknown): string {
  const msg = String((err as Error)?.message ?? err);
  if (/User rejected|rejected the request/i.test(msg)) return 'You cancelled in your wallet';
  if (/insufficient|0x1\b/i.test(msg)) return 'Not enough balance';
  if (/StaleQuote|0x17/i.test(msg)) return 'Price moved, try again';
  return msg.length > 90 ? `${msg.slice(0, 90)}…` : msg;
}
