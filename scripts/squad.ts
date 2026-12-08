// Squads: buy up to 5 legs in one tx, sell a leg, watch live value, claim.
//   pnpm squad buy   --match <replay> [--run <id>] --legs "1:yes:20,3:yes:20,4:no:20" [--user test-user]
//   pnpm squad sell  --squad <pubkey> --leg 2         (legs are numbered from 1)
//   pnpm squad watch --squad <pubkey> [--match <replay>]
//   pnpm squad claim --squad <pubkey>
//   pnpm squad cashout --squad <pubkey>          (sell every open pick in one tx)
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { type Keypair, PublicKey, Transaction, TransactionInstruction } from '@solana/web3.js';
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync } from '@solana/spl-token';
import WebSocket from 'ws';
import {
  describeMarket,
  fromUnits,
  type CashoutQuoteFields,
  type QuoteFields,
  type Scope,
  type Side,
  type SquadQuoteFields,
  type Stat,
} from '@possession/shared';
import {
  buildV0Tx,
  buySquadIx,
  cashoutSquadIx,
  claimSquadIx,
  enumName,
  quoteArg,
  sellLegIx,
  squadPda,
  txSize,
} from '@possession/shared/client';
import { storedAlt } from './lib/alts.js';
import { connection, envPubkey, loadKeypair, type KeyName } from './lib/common.js';
import { matchPdas, matchRef, program, type MatchRef } from './lib/match.js';

const BOT = () => process.env.HOUSE_BOT_URL ?? 'http://127.0.0.1:8788';
const BOT_WS = () =>
  process.env.HOUSE_BOT_WS ?? `ws://127.0.0.1:${process.env.HOUSE_WS_PORT ?? 8789}`;
const ORACLE_WS = () => `ws://127.0.0.1:${process.env.ORACLE_WS_PORT ?? 8787}`;
const RETRYABLE = /StaleQuote|QuoteExpired|blockhash|timed out|fetch failed|not live/i;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface LegRequest {
  marketId: number;
  side: Side;
  usdc: number;
}

/** "1:yes:20,3:no:15" -> legs. */
export function parseLegs(spec: string): LegRequest[] {
  const legs = spec.split(',').map((part) => {
    const [id, side, usdc] = part.trim().split(':');
    if (!id || (side !== 'yes' && side !== 'no') || !(Number(usdc) > 0)) {
      throw new Error(`bad leg "${part}" (want <marketId>:<yes|no>:<usdc>)`);
    }
    return { marketId: Number(id), side: side as Side, usdc: Number(usdc) };
  });
  if (legs.length < 1 || legs.length > 5) throw new Error('a slip needs 1-5 legs');
  return legs;
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BOT()}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as T & { error?: string };
  if (!res.ok) throw new Error(`${path} rejected (${res.status}): ${json.error}`);
  return json;
}

const accountsFor = (user: Keypair) => {
  const usdcMint = envPubkey('USDC_MINT');
  return {
    owner: user.publicKey,
    usdcMint,
    ownerTokenAccount: getAssociatedTokenAddressSync(usdcMint, user.publicKey),
    tokenProgram: TOKEN_PROGRAM_ID,
  };
};

/** Lowest squad id this owner has not used in the match. */
export async function nextSquadId(ref: MatchRef, owner: PublicKey): Promise<number> {
  const p = program(loadKeypair('house'));
  const { matchState } = matchPdas(p.programId, ref);
  for (let start = 1; ; start += 50) {
    const ids = Array.from({ length: 50 }, (_, i) => start + i);
    const infos = await connection().getMultipleAccountsInfo(
      ids.map((id) => squadPda(p.programId, matchState, owner, id)),
    );
    const free = infos.findIndex((i) => i === null);
    if (free >= 0) return ids[free]!;
  }
}

interface SquadQuoteResponse {
  squad: string;
  quote: {
    owner: string;
    matchState: string;
    squadId: number;
    legs: { market: string; marketId: number; side: Side; shares: string; usdcAmount: string }[];
    totalUsdc: string;
    matchLastSeq: number;
    expiresAt: string;
    nonce: string;
  };
  prices: { marketId: number; side: Side; avg: number }[];
  ed25519Ix: { programId: string; data: string };
}

export interface BoughtSquad {
  squad: PublicKey;
  squadId: number;
  signature: string;
  txBytes: number;
  totalUsdc: number;
  legs: {
    marketId: number;
    market: string;
    side: Side;
    shares: number;
    usdc: number;
    avg: number;
  }[];
}

/** Quote a squad from the house bot and buy every leg in ONE v0 transaction (ALT from data/alts.json). */
export async function buySquad(
  ref: MatchRef,
  legs: LegRequest[],
  opts: { user?: Keypair; squadId?: number; attempts?: number; log?: (m: string) => void } = {},
): Promise<BoughtSquad> {
  const user = opts.user ?? loadKeypair('test-user');
  const log = opts.log ?? (() => {});
  const conn = connection();
  const p = program(user);
  const altAddress = storedAlt(ref);
  if (!altAddress)
    throw new Error(
      `no lookup table for ${ref.label}: run "pnpm alt:create --match ${ref.name}${ref.runId ? ` --run ${ref.runId}` : ''}"`,
    );
  const alt = (await conn.getAddressLookupTable(altAddress)).value;
  if (!alt) throw new Error(`lookup table ${altAddress.toBase58()} not found on this cluster`);
  const squadId = opts.squadId ?? (await nextSquadId(ref, user.publicKey));
  let lastErr: unknown;

  for (let attempt = 1; attempt <= (opts.attempts ?? 4); attempt++) {
    try {
      const body = await postJson<SquadQuoteResponse>('/squad-quote', {
        owner: user.publicKey.toBase58(),
        squad_id: squadId,
        legs: legs.map((l) => ({ market: l.marketId, side: l.side, usdc: l.usdc })),
      });
      const q = body.quote;
      const fields: SquadQuoteFields = {
        owner: new PublicKey(q.owner).toBytes(),
        matchState: new PublicKey(q.matchState).toBytes(),
        squadId: q.squadId,
        legs: q.legs.map((l) => ({
          market: new PublicKey(l.market).toBytes(),
          side: l.side,
          shares: BigInt(l.shares),
          usdcAmount: BigInt(l.usdcAmount),
        })),
        totalUsdc: BigInt(q.totalUsdc),
        matchLastSeq: q.matchLastSeq,
        expiresAt: BigInt(q.expiresAt),
        nonce: BigInt(q.nonce),
      };
      const verify = new TransactionInstruction({
        programId: new PublicKey(body.ed25519Ix.programId),
        keys: [],
        data: Buffer.from(body.ed25519Ix.data, 'base64'),
      });
      const ix = await buySquadIx(p, fields, accountsFor(user));
      const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash();
      const tx = buildV0Tx(user.publicKey, blockhash, [verify, ix], [alt]);
      tx.sign([user]);
      const txBytes = txSize(tx);
      const signature = await conn.sendTransaction(tx);
      const res = await conn.confirmTransaction(
        { signature, blockhash, lastValidBlockHeight },
        'confirmed',
      );
      if (res.value.err) {
        const logs =
          (
            await conn.getTransaction(signature, {
              maxSupportedTransactionVersion: 0,
              commitment: 'confirmed',
            })
          )?.meta?.logMessages ?? [];
        throw Object.assign(new Error(`buy_squad failed: ${JSON.stringify(res.value.err)}`), {
          logs,
        });
      }
      return {
        squad: new PublicKey(body.squad),
        squadId,
        signature,
        txBytes,
        totalUsdc: fromUnits(fields.totalUsdc),
        legs: q.legs.map((l, i) => ({
          marketId: l.marketId,
          market: l.market,
          side: l.side,
          shares: fromUnits(BigInt(l.shares)),
          usdc: fromUnits(BigInt(l.usdcAmount)),
          avg: body.prices[i]!.avg,
        })),
      };
    } catch (err) {
      lastErr = err;
      const text = `${String(err)} ${((err as { logs?: string[] }).logs ?? []).join(' ')}`;
      if (!RETRYABLE.test(text)) throw err;
      log(`  squad buy attempt ${attempt} failed (${text.match(RETRYABLE)?.[0]}); requoting`);
      await sleep(500 * attempt);
    }
  }
  throw lastErr;
}

interface QuoteResponse {
  quote: {
    market: string;
    owner: string;
    side: Side;
    action: 'sell';
    shares: string;
    usdcAmount: string;
    matchLastSeq: number;
    expiresAt: string;
    nonce: string;
  };
  ed25519Ix: { programId: string; data: string };
}

/** Sell one leg (0-based index) in full at a fresh sell quote. */
export async function sellSquadLeg(
  squad: PublicKey,
  legIndex: number,
  opts: { user?: Keypair; attempts?: number; log?: (m: string) => void } = {},
): Promise<{ signature: string; shares: number; usdc: number; market: string }> {
  const user = opts.user ?? loadKeypair('test-user');
  const log = opts.log ?? (() => {});
  const p = program(user);
  const s = await p.account.squad.fetch(squad);
  const leg = s.legs[legIndex];
  if (!leg) throw new Error(`squad has ${s.legs.length} legs; no leg ${legIndex + 1}`);
  if (leg.sold) throw new Error(`leg ${legIndex + 1} is already sold`);
  let lastErr: unknown;
  for (let attempt = 1; attempt <= (opts.attempts ?? 4); attempt++) {
    try {
      const body = await postJson<QuoteResponse>('/quote', {
        market: leg.market.toBase58(),
        owner: user.publicKey.toBase58(),
        side: leg.side === 0 ? 'yes' : 'no',
        action: 'sell',
        shares: fromUnits(BigInt(leg.shares.toString())),
      });
      const q = body.quote;
      const fields: QuoteFields = {
        market: new PublicKey(q.market).toBytes(),
        owner: new PublicKey(q.owner).toBytes(),
        side: q.side,
        action: 'sell',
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
      const ix = await sellLegIx(p, quoteArg(fields), {
        ...accountsFor(user),
        squad,
        matchState: s.matchState,
        market: leg.market,
        legIndex,
      });
      const signature = await p.provider.sendAndConfirm!(new Transaction().add(verify, ix), []);
      return {
        signature,
        shares: fromUnits(fields.shares),
        usdc: fromUnits(fields.usdcAmount),
        market: q.market,
      };
    } catch (err) {
      lastErr = err;
      const text = `${String(err)} ${((err as { logs?: string[] }).logs ?? []).join(' ')}`;
      if (!RETRYABLE.test(text)) throw err;
      log(
        `  sell leg ${legIndex + 1} attempt ${attempt} failed (${text.match(RETRYABLE)?.[0]}); requoting`,
      );
      await sleep(500 * attempt);
    }
  }
  throw lastErr;
}

interface CashoutQuoteResponse {
  quote: {
    owner: string;
    squad: string;
    legs: { legIndex: number; market: string; shares: string; usdcAmount: string }[];
    totalUsdc: string;
    matchLastSeq: number;
    expiresAt: string;
    nonce: string;
  };
  totalUsdc: number;
  legs: { leg: number; marketId: number | null; side: Side; shares: number; usdc: number }[];
  ed25519Ix: { programId: string; data: string };
}

/**
 * cashout_squad: sell every open pick in one v0 tx at one /cashout-quote. Returns the quoted
 * total and the owner's measured pUSDC change, so callers can check they match.
 */
export async function cashoutSquad(
  ref: MatchRef,
  squad: PublicKey,
  opts: { user?: Keypair; attempts?: number; log?: (m: string) => void } = {},
): Promise<{
  signature: string;
  txBytes: number;
  quotedUsdc: number;
  receivedUsdc: number;
  legs: CashoutQuoteResponse['legs'];
}> {
  const user = opts.user ?? loadKeypair('test-user');
  const log = opts.log ?? (() => {});
  const conn = connection();
  const p = program(user);
  const altAddress = storedAlt(ref);
  const alt = altAddress ? (await conn.getAddressLookupTable(altAddress)).value : null;
  if (!alt) throw new Error(`no lookup table for ${ref.label} on this cluster`);
  const s = await p.account.squad.fetch(squad);
  const ata = accountsFor(user).ownerTokenAccount;
  let lastErr: unknown;
  for (let attempt = 1; attempt <= (opts.attempts ?? 4); attempt++) {
    try {
      const body = await postJson<CashoutQuoteResponse>('/cashout-quote', {
        owner: user.publicKey.toBase58(),
        squad: squad.toBase58(),
      });
      const q = body.quote;
      const fields: CashoutQuoteFields = {
        owner: new PublicKey(q.owner).toBytes(),
        squad: new PublicKey(q.squad).toBytes(),
        legs: q.legs.map((l) => ({
          legIndex: l.legIndex,
          market: new PublicKey(l.market).toBytes(),
          shares: BigInt(l.shares),
          usdcAmount: BigInt(l.usdcAmount),
        })),
        totalUsdc: BigInt(q.totalUsdc),
        matchLastSeq: q.matchLastSeq,
        expiresAt: BigInt(q.expiresAt),
        nonce: BigInt(q.nonce),
      };
      const verify = new TransactionInstruction({
        programId: new PublicKey(body.ed25519Ix.programId),
        keys: [],
        data: Buffer.from(body.ed25519Ix.data, 'base64'),
      });
      const ix = await cashoutSquadIx(p, fields, {
        ...accountsFor(user),
        matchState: s.matchState,
      });
      const before = BigInt((await conn.getTokenAccountBalance(ata, 'confirmed')).value.amount);
      const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash();
      const tx = buildV0Tx(user.publicKey, blockhash, [verify, ix], [alt]);
      tx.sign([user]);
      const txBytes = txSize(tx);
      const signature = await conn.sendTransaction(tx);
      const res = await conn.confirmTransaction(
        { signature, blockhash, lastValidBlockHeight },
        'confirmed',
      );
      if (res.value.err) {
        const logs =
          (
            await conn.getTransaction(signature, {
              maxSupportedTransactionVersion: 0,
              commitment: 'confirmed',
            })
          )?.meta?.logMessages ?? [];
        throw Object.assign(new Error(`cashout_squad failed: ${JSON.stringify(res.value.err)}`), {
          logs,
        });
      }
      const after = BigInt((await conn.getTokenAccountBalance(ata, 'confirmed')).value.amount);
      return {
        signature,
        txBytes,
        quotedUsdc: fromUnits(fields.totalUsdc),
        receivedUsdc: fromUnits(after - before),
        legs: body.legs,
      };
    } catch (err) {
      lastErr = err;
      const text = `${String(err)} ${((err as { logs?: string[] }).logs ?? []).join(' ')}`;
      if (!RETRYABLE.test(text)) throw err;
      log(`  cash out attempt ${attempt} failed (${text.match(RETRYABLE)?.[0]}); requoting`);
      await sleep(500 * attempt);
    }
  }
  throw lastErr;
}

/** claim_squad: returns the pUSDC paid. */
export async function claimSquad(
  squad: PublicKey,
  opts: { user?: Keypair } = {},
): Promise<{ signature: string; payout: number }> {
  const user = opts.user ?? loadKeypair('test-user');
  const p = program(user);
  const s = await p.account.squad.fetch(squad);
  const ix = await claimSquadIx(p, {
    ...accountsFor(user),
    squad,
    markets: s.legs.map((l) => l.market),
  });
  const ata = accountsFor(user).ownerTokenAccount;
  const before = BigInt((await p.provider.connection.getTokenAccountBalance(ata)).value.amount);
  const signature = await p.provider.sendAndConfirm!(new Transaction().add(ix), []);
  const after = BigInt((await p.provider.connection.getTokenAccountBalance(ata)).value.amount);
  return { signature, payout: fromUnits(after - before) };
}

export interface SquadMessage {
  squad: string;
  status: 'active' | 'settled';
  totalStake: number;
  minute: number;
  seq: number;
  markValue: number;
  cashOutValue: number;
  pnlPct: number;
  legs: {
    market: string;
    side: Side;
    shares: number;
    price: number;
    value: number;
    status: string;
  }[];
}

/** Subscribe to ws channel squad:<pubkey> on the house bot. */
export function subscribeSquad(
  squad: PublicKey | string,
  onMessage: (m: SquadMessage) => void,
): WebSocket {
  const ws = new WebSocket(`${BOT_WS()}/?channel=squad:${squad.toString()}`);
  ws.on('message', (data) => {
    const msg = JSON.parse(String(data)) as { channel?: string } & SquadMessage;
    if (msg.channel === `squad:${squad.toString()}`) onMessage(msg);
  });
  ws.on('error', () => {});
  return ws;
}

/** Live terminal view, redrawn in place. */
async function watch(squad: PublicKey, ref: MatchRef): Promise<void> {
  const p = program(loadKeypair('house'));
  const s = await p.account.squad.fetch(squad);
  const labels = new Map<string, string>();
  for (const leg of s.legs) {
    const m = await p.account.market.fetch(leg.market);
    labels.set(
      leg.market.toBase58(),
      `#${m.marketId} ${describeMarket({ stat: enumName<Stat>(m.stat), scope: enumName<Scope>(m.scope), threshold: m.threshold }, ref.home, ref.away)}`,
    );
  }
  let lastEvent = '-';
  let last: SquadMessage | undefined;
  let drawn = 0;
  const draw = () => {
    if (!last) return;
    const lines = [
      `Squad ${squad.toBase58()}  (${last.status})`,
      `minute ${last.minute}'   seq ${last.seq}   last event: ${lastEvent}`,
      '',
      ...last.legs.map((l) => {
        const label = (labels.get(l.market) ?? l.market).padEnd(34);
        const state = l.status === 'open' ? `@ ${l.price.toFixed(3)}` : l.status.toUpperCase();
        return `  ${label} ${l.side.toUpperCase().padEnd(3)} ${l.shares.toFixed(2).padStart(8)} sh  ${state.padEnd(8)} $${l.value.toFixed(2).padStart(7)}`;
      }),
      '',
      `  mark value $${last.markValue.toFixed(2)}   cash-out $${last.cashOutValue.toFixed(2)}   stake $${last.totalStake.toFixed(2)}   P&L ${last.pnlPct >= 0 ? '+' : ''}${last.pnlPct.toFixed(2)}%`,
    ];
    if (drawn) process.stdout.write(`\x1b[${drawn}A`);
    for (const line of lines) process.stdout.write(`\x1b[2K${line}\n`);
    drawn = lines.length;
  };
  const oracle = new WebSocket(ORACLE_WS());
  oracle.on('error', () => {});
  oracle.on('message', (data) => {
    const msg = JSON.parse(String(data)) as {
      type: string;
      status?: string;
      event?: { minute: number; type: string; team: string; player?: string };
    };
    if (msg.type === 'event' && msg.event) {
      lastEvent = `${msg.event.minute}' ${msg.event.type} ${msg.event.team}${msg.event.player ? ` (${msg.event.player})` : ''}`;
    } else if (msg.type === 'status' && msg.status) lastEvent = `status ${msg.status}`;
    draw();
  });
  subscribeSquad(squad, (m) => {
    last = m;
    draw();
  });
  await new Promise(() => {});
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const usage = `Usage:
  pnpm squad buy   --match <replay> [--run <id>] --legs "1:yes:20,3:yes:20" [--user test-user|test-user-2]
  pnpm squad sell  --squad <pubkey> --leg <n>   (legs numbered from 1)
  pnpm squad watch --squad <pubkey> [--match <replay>]
  pnpm squad claim --squad <pubkey> [--user test-user]
  pnpm squad cashout --squad <pubkey> [--match <replay>] [--run <id>]`;
  const [cmd, ...rest] = process.argv.slice(2).filter((a) => a !== '--');
  const { values } = parseArgs({
    args: rest,
    options: {
      match: { type: 'string', default: 'liv-mun-2026-11-22' },
      run: { type: 'string' },
      legs: { type: 'string' },
      squad: { type: 'string' },
      leg: { type: 'string' },
      user: { type: 'string', default: 'test-user' },
    },
  });
  const user = loadKeypair(values.user as KeyName);
  const ref = matchRef(values.match!, values.run);
  const run = async () => {
    if (cmd === 'buy' && values.legs) {
      const r = await buySquad(ref, parseLegs(values.legs), { user, log: console.log });
      console.log(
        `squad ${r.squad.toBase58()} (#${r.squadId}) bought for $${r.totalUsdc.toFixed(2)} in one tx (${r.txBytes} bytes): ${r.signature}`,
      );
      r.legs.forEach((l, i) =>
        console.log(
          `  leg ${i + 1}: #${l.marketId} ${l.side.toUpperCase()} ${l.shares.toFixed(3)} sh for $${l.usdc.toFixed(2)} (avg ${l.avg.toFixed(3)})`,
        ),
      );
    } else if (cmd === 'sell' && values.squad && values.leg) {
      const r = await sellSquadLeg(new PublicKey(values.squad), Number(values.leg) - 1, {
        user,
        log: console.log,
      });
      console.log(
        `sold leg ${values.leg}: ${r.shares.toFixed(3)} sh for $${r.usdc.toFixed(2)}: ${r.signature}`,
      );
    } else if (cmd === 'watch' && values.squad) {
      await watch(new PublicKey(values.squad), ref);
    } else if (cmd === 'cashout' && values.squad) {
      const r = await cashoutSquad(ref, new PublicKey(values.squad), { user, log: console.log });
      console.log(
        `cashed out ${r.legs.length} picks for $${r.quotedUsdc.toFixed(2)} in one tx (${r.txBytes} bytes), received $${r.receivedUsdc.toFixed(2)}: ${r.signature}`,
      );
      r.legs.forEach((l) =>
        console.log(
          `  pick ${l.leg + 1}: #${l.marketId} ${l.side.toUpperCase()} ${l.shares.toFixed(3)} sh -> $${l.usdc.toFixed(2)}`,
        ),
      );
    } else if (cmd === 'claim' && values.squad) {
      const r = await claimSquad(new PublicKey(values.squad), { user });
      console.log(`claimed $${r.payout.toFixed(2)}: ${r.signature}`);
    } else {
      console.log(usage);
      process.exit(1);
    }
  };
  run().catch((err) => {
    console.error(String(err));
    for (const l of (err as { logs?: string[] }).logs ?? []) console.error(`  ${l}`);
    process.exit(1);
  });
}
