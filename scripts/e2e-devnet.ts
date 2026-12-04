// Phase 2 end-to-end on devnet: new run id -> markets -> house bot -> oracle 20x -> trades -> resolve -> claim.
import { spawn, type ChildProcess } from 'node:child_process';
import { resolve as resolvePath } from 'node:path';
import { getAccount, getAssociatedTokenAddressSync } from '@solana/spl-token';
import WebSocket from 'ws';
import { fromUnits } from '@possession/shared';
import { marketStatusName } from '@possession/shared/client';
import { claimAll } from './claim-all.js';
import { createMarkets } from './create-markets.js';
import { ROOT, connection, envPubkey, loadKeypair } from './lib/common.js';
import { LIV_MUN_MARKETS, marketLabel, matchPdas, matchRef, program } from './lib/match.js';
import { resolveAll } from './resolve-all.js';
import { trade, type TradeRequest } from './trade.js';

const MATCH = 'liv-mun-2026-11-22';
const SPEED = Number(process.env.E2E_SPEED ?? 20);
const runId = process.env.E2E_RUN ?? `e2e-${Date.now().toString(36)}`;
const ref = matchRef(MATCH, runId);

const t0 = Date.now();
const log = (msg: string) =>
  console.log(`[${((Date.now() - t0) / 1000).toFixed(1).padStart(6)}s] ${msg}`);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Children are always stopped, even if the run fails. */
const children: ChildProcess[] = [];
function stopChildren(): void {
  for (const c of children) if (c.exitCode === null) c.kill('SIGTERM');
}
process.on('exit', stopChildren);
process.on('SIGINT', () => process.exit(130));

/** Connect to a WebSocket, retrying until it accepts. */
async function connectWs(url: string, attempts = 30): Promise<WebSocket> {
  for (let i = 0; i < attempts; i++) {
    const ws = new WebSocket(url);
    const ok = await new Promise<boolean>((r) => {
      ws.once('open', () => r(true));
      ws.once('error', () => r(false));
    });
    if (ok) return ws;
    await sleep(500);
  }
  throw new Error(`could not connect to ${url}`);
}

/** Spawn a workspace service and resolve once it prints its ready line. */
function startService(
  service: 'house-bot' | 'oracle',
  args: string[],
  ready: RegExp,
): Promise<ChildProcess> {
  const name = service;
  const cwd = resolvePath(ROOT, 'services', service);
  return new Promise((resolve, reject) => {
    // Run tsx directly (not via pnpm) so SIGTERM reaches the service itself.
    const child = spawn(resolvePath(cwd, 'node_modules/.bin/tsx'), ['src/index.ts', ...args], {
      cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    children.push(child);
    let isReady = false;
    const onLine = (line: string) => {
      if (!line.trim() || /bigint: Failed/.test(line)) return;
      console.log(`    ${name} | ${line}`);
      if (!isReady && ready.test(line)) {
        isReady = true;
        resolve(child);
      }
    };
    for (const stream of [child.stdout!, child.stderr!]) {
      let buf = '';
      stream.on('data', (d: Buffer) => {
        buf += d.toString();
        const lines = buf.split('\n');
        buf = lines.pop() ?? '';
        lines.forEach(onLine);
      });
    }
    child.on('exit', (code) => {
      if (!isReady) reject(new Error(`${name} exited early (${code})`));
    });
  });
}

interface Ledger {
  bought: number;
  boughtShares: number;
  sold: number;
  claimed: number;
  side?: 'yes' | 'no';
}

function printTable(rows: string[][]): void {
  const widths = rows[0]!.map((_, i) => Math.max(...rows.map((r) => r[i]!.length)));
  rows.forEach((r, i) => {
    console.log('  ' + r.map((cell, j) => cell.padEnd(widths[j]!)).join('  '));
    if (i === 0) console.log('  ' + widths.map((w) => '-'.repeat(w)).join('  '));
  });
}

async function main() {
  const user = loadKeypair('test-user');
  const usdcMint = envPubkey('USDC_MINT');
  const userAta = getAssociatedTokenAddressSync(usdcMint, user.publicKey);
  const balance = async () => fromUnits((await getAccount(connection(), userAta)).amount);
  const startBalance = await balance();
  const ledger = new Map<number, Ledger>(
    LIV_MUN_MARKETS.map((d) => [d.marketId, { bought: 0, boughtShares: 0, sold: 0, claimed: 0 }]),
  );

  log(
    `run ${ref.label} (speed ${SPEED}x), test-user ${user.publicKey.toBase58()}, start ${startBalance.toFixed(2)} pUSDC`,
  );
  log('creating match + markets');
  await createMarkets(ref, (m) => log(m));

  const bot = await startService(
    'house-bot',
    ['--match', MATCH, '--run', runId],
    /house-bot ready/,
  );
  const oracle = await startService(
    'oracle',
    ['--match', MATCH, '--run', runId, '--speed', String(SPEED), '--no-init', '--start-delay', '8'],
    /oracle ready/,
  );
  const oracleDone = new Promise<number | null>((r) => oracle.on('exit', r));

  const doTrade = async (req: TradeRequest) => {
    const r = await trade(ref, req, { user, log });
    const l = ledger.get(req.marketId)!;
    if (req.action === 'buy') {
      l.bought += r.usdc;
      l.boughtShares += r.shares;
      l.side = req.side;
    } else {
      l.sold += r.usdc;
    }
    log(
      `${req.action} #${req.marketId} ${req.side.toUpperCase()}: ${r.shares.toFixed(3)} sh for ${r.usdc.toFixed(3)} pUSDC (avg ${r.avgPrice.toFixed(3)})`,
    );
    return r;
  };

  // Drive trades from the oracle feed.
  const ws = await connectWs('ws://127.0.0.1:8787');
  ws.on('error', (err) => log(`oracle feed error: ${err.message}`));
  let kickoffTrades: Promise<number> | undefined;
  let midMatchSell: Promise<unknown> | undefined;
  ws.on('message', (data) => {
    const msg = JSON.parse(String(data)) as {
      type: string;
      status?: string;
      event?: { seq: number };
    };
    if (msg.type === 'status' && msg.status === 'live' && !kickoffTrades) {
      kickoffTrades = (async () => {
        await sleep(1_500); // let the bot see Live
        await doTrade({ marketId: 1, side: 'yes', action: 'buy', usdc: 20 });
        const m3 = await doTrade({ marketId: 3, side: 'yes', action: 'buy', usdc: 20 });
        await doTrade({ marketId: 5, side: 'yes', action: 'buy', usdc: 20 });
        await doTrade({ marketId: 4, side: 'no', action: 'buy', usdc: 20 });
        return m3.shares;
      })();
    }
    if (msg.type === 'event' && msg.event?.seq === 3 && kickoffTrades && !midMatchSell) {
      // Liverpool 2-0 up at 13': sell the "Man United to score" position mid-match.
      midMatchSell = kickoffTrades.then((m3Shares) =>
        doTrade({ marketId: 3, side: 'yes', action: 'sell', shares: m3Shares }),
      );
    }
  });

  const code = await oracleDone;
  log(`oracle finished (exit ${code})`);
  await kickoffTrades;
  await midMatchSell;
  ws.close();

  await sleep(4_000); // let the keeper resolve NO markets at full time
  log('resolve-all');
  await resolveAll(ref, (m) => log(m));
  log('claim-all');
  const claimed = await claimAll(ref, { user, log: (m) => log(m) });
  for (const [id, usdc] of claimed) ledger.get(id)!.claimed = usdc;

  stopChildren();
  void bot;
  const endBalance = await balance();

  const p = program(user);
  const { market } = matchPdas(p.programId, ref);
  const rows: string[][] = [['#', 'Market', 'Position', 'Entry', 'Status', 'P&L']];
  let total = 0;
  for (const def of LIV_MUN_MARKETS) {
    const m = await p.account.market.fetch(market(def.marketId));
    const l = ledger.get(def.marketId)!;
    const status = marketStatusName(m.status);
    const statusText =
      status === 'open'
        ? 'Open'
        : `${status === 'resolvedYes' ? 'ResolvedYes' : 'ResolvedNo'} at ${m.resolvedMinute}'`;
    const traded = l.bought > 0;
    const pnl = l.sold + l.claimed - l.bought;
    total += pnl;
    rows.push([
      String(def.marketId),
      marketLabel(def, ref),
      traded
        ? `${l.side!.toUpperCase()} $${l.bought.toFixed(2)}${l.sold ? ` (sold $${l.sold.toFixed(2)})` : ''}`
        : '-',
      traded ? (l.bought / l.boughtShares).toFixed(3) : '-',
      statusText,
      traded ? `${pnl >= 0 ? '+' : ''}${pnl.toFixed(2)}` : '-',
    ]);
  }
  console.log(`\nSummary: ${ref.label}`);
  printTable(rows);
  const delta = endBalance - startBalance;
  console.log(`\n  P&L total        ${total >= 0 ? '+' : ''}${total.toFixed(2)} pUSDC`);
  console.log(
    `  test-user pUSDC  ${startBalance.toFixed(2)} -> ${endBalance.toFixed(2)} (${delta >= 0 ? '+' : ''}${delta.toFixed(2)})`,
  );
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  stopChildren();
  process.exit(1);
});
