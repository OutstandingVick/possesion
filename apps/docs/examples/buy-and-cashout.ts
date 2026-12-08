// Buy a slip and cash it out through the house bot's API (the same flow the app uses).
// Typechecked with `pnpm --filter @possession/docs check:examples`.
import { Connection, Keypair, VersionedTransaction } from '@solana/web3.js';

const BOT = 'https://possession-house.fly.dev';
const RPC = 'https://api.devnet.solana.com';

interface TxResponse {
  tx: string;
  txBytes: number;
  blockhash: string;
  lastValidBlockHeight: number;
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BOT}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as T & { error?: string };
  if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
  return json;
}

/** Sign the house bot's unsigned v0 transaction with the owner key and send it. */
async function signAndSend(conn: Connection, owner: Keypair, r: TxResponse): Promise<string> {
  const tx = VersionedTransaction.deserialize(Buffer.from(r.tx, 'base64'));
  tx.sign([owner]);
  const sig = await conn.sendTransaction(tx);
  await conn.confirmTransaction(
    { signature: sig, blockhash: r.blockhash, lastValidBlockHeight: r.lastValidBlockHeight },
    'confirmed',
  );
  return sig;
}

export async function buyAndCashOut(owner: Keypair) {
  const conn = new Connection(RPC, 'confirmed');

  // 1. Demo faucet: 100 pUSDC + a little SOL (skipped if already funded).
  await post('/demo/fund', { owner: owner.publicKey.toBase58() });

  // 2. Buy three legs in one transaction (match live, before the join cutoff).
  const buy = await post<TxResponse & { squad: string; totalUsdc: number }>('/tx/buy-squad', {
    owner: owner.publicKey.toBase58(),
    legs: [
      { market: 1, side: 'yes', usdc: 5 },
      { market: 3, side: 'yes', usdc: 5 },
      { market: 5, side: 'no', usdc: 5 },
    ],
  });
  const buySig = await signAndSend(conn, owner, buy);
  console.log(`bought ${buy.squad} for $${buy.totalUsdc} (${buy.txBytes} bytes): ${buySig}`);

  // 3. Later: cash out every open leg in one transaction. Quotes expire after 15 s and go
  //    stale on any new match event, so request the transaction right before signing.
  const out = await post<TxResponse & { totalUsdc: number }>('/tx/cashout-squad', {
    owner: owner.publicKey.toBase58(),
    squad: buy.squad,
  });
  const outSig = await signAndSend(conn, owner, out);
  console.log(`cashed out for $${out.totalUsdc} (${out.txBytes} bytes): ${outSig}`);
}
