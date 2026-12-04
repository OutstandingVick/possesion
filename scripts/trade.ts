import { pathToFileURL } from 'node:url';
import { Keypair, PublicKey, Transaction, TransactionInstruction } from '@solana/web3.js';
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync } from '@solana/spl-token';
import { fromUnits, type QuoteFields, type Side, type TradeAction } from '@possession/shared';
import { tradeIx } from '@possession/shared/client';
import { envPubkey, loadKeypair } from './lib/common.js';
import { matchPdas, parseMatchArgs, program, type MatchRef } from './lib/match.js';

export interface TradeRequest {
  marketId: number;
  side: Side;
  action: TradeAction;
  usdc?: number;
  shares?: number;
}

export interface TradeResult {
  signature: string;
  shares: number;
  usdc: number;
  avgPrice: number;
}

interface QuoteResponse {
  quote: {
    market: string;
    owner: string;
    side: Side;
    action: TradeAction;
    shares: string;
    usdcAmount: string;
    matchLastSeq: number;
    expiresAt: string;
    nonce: string;
  };
  price: { avg: number };
  ed25519Ix: { programId: string; data: string };
}

const RETRYABLE = /StaleQuote|InvalidNonce|QuoteExpired|blockhash|timed out|fetch failed/i;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Get a signed quote from the house bot and submit [Ed25519 verify, buy|sell] as `user`. */
export async function trade(
  ref: MatchRef,
  req: TradeRequest,
  opts: { user?: Keypair; bot?: string; attempts?: number; log?: (m: string) => void } = {},
): Promise<TradeResult> {
  const user = opts.user ?? loadKeypair('test-user');
  const bot = opts.bot ?? process.env.HOUSE_BOT_URL ?? 'http://127.0.0.1:8788';
  const log = opts.log ?? (() => {});
  const p = program(user);
  const usdcMint = envPubkey('USDC_MINT');
  const { matchState } = matchPdas(p.programId, ref);
  let lastErr: unknown;

  for (let attempt = 1; attempt <= (opts.attempts ?? 4); attempt++) {
    try {
      const res = await fetch(`${bot}/quote`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          market: req.marketId,
          owner: user.publicKey.toBase58(),
          side: req.side,
          action: req.action,
          ...(req.shares !== undefined ? { shares: req.shares } : { usdc: req.usdc }),
        }),
      });
      const body = (await res.json()) as QuoteResponse & { error?: string };
      if (!res.ok) throw new Error(`quote rejected (${res.status}): ${body.error}`);

      const q = body.quote;
      const fields: QuoteFields = {
        market: new PublicKey(q.market).toBytes(),
        owner: new PublicKey(q.owner).toBytes(),
        side: q.side,
        action: q.action,
        shares: BigInt(q.shares),
        usdcAmount: BigInt(q.usdcAmount),
        matchLastSeq: q.matchLastSeq,
        expiresAt: BigInt(q.expiresAt),
        nonce: BigInt(q.nonce),
      };
      const verify = new TransactionInstruction({
        programId: new PublicKey(body.ed25519Ix.programId),
        keys: [],
        data: Buffer.from(body.ed25519Ix.data, 'base64'),
      });
      const ix = await tradeIx(p, fields, {
        matchState,
        market: new PublicKey(q.market),
        owner: user.publicKey,
        usdcMint,
        ownerTokenAccount: getAssociatedTokenAddressSync(usdcMint, user.publicKey),
        tokenProgram: TOKEN_PROGRAM_ID,
      });
      const signature = await p.provider.sendAndConfirm!(new Transaction().add(verify, ix), []);
      return {
        signature,
        shares: fromUnits(fields.shares),
        usdc: fromUnits(fields.usdcAmount),
        avgPrice: body.price.avg,
      };
    } catch (err) {
      lastErr = err;
      const text = `${String(err)} ${((err as { logs?: string[] }).logs ?? []).join(' ')}`;
      if (!RETRYABLE.test(text)) throw err;
      log(
        `  trade #${req.marketId} attempt ${attempt} failed (${text.match(RETRYABLE)?.[0]}); requoting`,
      );
      await sleep(500 * attempt);
    }
  }
  throw lastErr;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const usage =
    'Usage: pnpm trade --market N --side yes|no (--buy|--sell) (--usdc X | --shares X) [--match <replay>] [--run <id>]';
  const { ref, values } = parseMatchArgs(
    {
      market: { type: 'string' },
      side: { type: 'string' },
      buy: { type: 'boolean', default: false },
      sell: { type: 'boolean', default: false },
      usdc: { type: 'string' },
      shares: { type: 'string' },
    },
    usage,
  );
  const side = values.side as Side;
  if (
    !values.market ||
    (side !== 'yes' && side !== 'no') ||
    values.buy === values.sell ||
    (values.usdc === undefined) === (values.shares === undefined)
  ) {
    console.log(usage);
    process.exit(1);
  }
  trade(
    ref,
    {
      marketId: Number(values.market),
      side,
      action: values.buy ? 'buy' : 'sell',
      usdc: values.usdc !== undefined ? Number(values.usdc) : undefined,
      shares: values.shares !== undefined ? Number(values.shares) : undefined,
    },
    { log: console.log },
  )
    .then((r) =>
      console.log(
        `${values.buy ? 'bought' : 'sold'} ${r.shares.toFixed(4)} ${side.toUpperCase()} on #${values.market} for ${r.usdc.toFixed(4)} pUSDC (avg ${r.avgPrice.toFixed(4)}): ${r.signature}`,
      ),
    )
    .catch((err) => {
      console.error(String(err));
      process.exit(1);
    });
}
