// Phase 3 end-to-end on devnet: new run -> markets -> ALT -> house bot -> oracle 20x -> two squads
// -> sell a leg after the 8' card -> full time -> resolve -> claim_squad for both.
import { getAccount, getAssociatedTokenAddressSync } from '@solana/spl-token';
import { fromUnits } from '@possession/shared';
import { createAlt } from './create-alt.js';
import { createMarkets } from './create-markets.js';
import { connection, envPubkey, loadKeypair } from './lib/common.js';
import { LIV_MUN_MARKETS, marketLabel, matchRef, program } from './lib/match.js';
import { connectWs, printTable, startService, stopChildren } from './lib/procs.js';
import { ensureTestUser2 } from './lib/users.js';
import { resolveAll } from './resolve-all.js';
import {
  buySquad,
  claimSquad,
  parseLegs,
  sellSquadLeg,
  subscribeSquad,
  type BoughtSquad,
  type SquadMessage,
} from './squad.js';

const MATCH = 'liv-mun-2026-11-22';
const SPEED = Number(process.env.E2E_SPEED ?? 20);
const runId = process.env.E2E_RUN ?? `sq-${Date.now().toString(36)}`;
const ref = matchRef(MATCH, runId);
const BOT = process.env.HOUSE_BOT_URL ?? 'http://127.0.0.1:8788';

const SQUAD_A = '1:yes:20,3:yes:20,4:no:20,5:yes:20,7:no:20';
const SQUAD_B = '2:yes:25,6:no:25,1:no:25,7:yes:25';
const SELL_LEG = 1; // 0-based: market 3 YES

const t0 = Date.now();
const log = (msg: string) =>
  console.log(`[${((Date.now() - t0) / 1000).toFixed(1).padStart(6)}s] ${msg}`);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const money = (n: number) => `$${n.toFixed(2)}`;
const pct = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`;

interface OracleMsg {
  type: string;
  status?: string;
  event?: { seq: number; minute: number; type: string; team: string; player?: string };
}

async function main() {
  const userA = loadKeypair('test-user');
  const mint = envPubkey('USDC_MINT');
  const ataA = getAssociatedTokenAddressSync(mint, userA.publicKey);
  const balanceA = async () => fromUnits((await getAccount(connection(), ataA)).amount);

  log(`run ${ref.label} (speed ${SPEED}x), test-user ${userA.publicKey.toBase58()}`);
  const userB = await ensureTestUser2((m) => log(m));
  log(`test-user-2 ${userB.publicKey.toBase58()}`);
  const startA = await balanceA();
  log(`test-user start ${startA.toFixed(2)} pUSDC`);

  log('creating match + markets');
  await createMarkets(ref, (m) => log(m));
  log('creating lookup table');
  await createAlt(ref, (m) => log(m));

  await startService(
    'house-bot',
    ['--match', MATCH, '--run', runId],
    /house-bot ready/,
    /book synced/,
  );
  const oracle = await startService(
    'oracle',
    ['--match', MATCH, '--run', runId, '--speed', String(SPEED), '--no-init', '--start-delay', '8'],
    /oracle ready/,
  );
  const oracleDone = new Promise<number | null>((r) => oracle.on('exit', r));

  // Timeline of squad A's mark value, one row per event (seq), frozen at the moment of the event.
  const events = new Map<number, string>([[0, 'kickoff']]);
  const timeline = new Map<string, { minute: number; event: string; value: number; pnl: number }>();
  let fullTime = false;
  const record = (m: SquadMessage, label?: string, minute = m.minute) => {
    const key = label ? `x:${label}` : fullTime && m.minute >= 90 ? 'ft' : `seq:${m.seq}`;
    const event =
      label ?? (fullTime && m.minute >= 90 ? 'full time' : (events.get(m.seq) ?? `seq ${m.seq}`));
    // Freeze each row at the value seen when its event first landed; later drift does not rewrite it.
    if (!label && timeline.has(key)) return;
    timeline.set(key, { minute, event, value: m.markValue, pnl: m.pnlPct });
  };
  let currentMinute = 0;
  let lastA: SquadMessage | undefined;

  let squadA: BoughtSquad | undefined;
  let squadB: BoughtSquad | undefined;
  let buys: Promise<void> | undefined;
  let sell: Promise<void> | undefined;
  let sold: { usdc: number; shares: number } | undefined;

  const ws = await connectWs('ws://127.0.0.1:8787');
  ws.on('error', (err) => log(`oracle feed error: ${err.message}`));
  ws.on('message', (data) => {
    const msg = JSON.parse(String(data)) as OracleMsg;
    if (msg.type === 'event' && msg.event) {
      const e = msg.event;
      currentMinute = e.minute;
      events.set(
        e.seq,
        `${e.type} ${e.team === 'home' ? ref.home : ref.away}${e.player ? ` (${e.player})` : ''}`,
      );
    }
    if (msg.type === 'status' && msg.status === 'fullTime') fullTime = true;

    if (msg.type === 'status' && msg.status === 'live' && !buys) {
      buys = (async () => {
        await sleep(1_500); // let the bot see Live
        squadA = await buySquad(ref, parseLegs(SQUAD_A), { user: userA, log });
        log(
          `squad A ${squadA.squad.toBase58()} bought: ${money(squadA.totalUsdc)} in ONE tx (${squadA.txBytes} bytes)`,
        );
        subscribeSquad(squadA.squad, (m) => {
          lastA = m;
          record(m);
        });
        squadB = await buySquad(ref, parseLegs(SQUAD_B), { user: userB, log });
        log(
          `squad B ${squadB.squad.toBase58()} bought: ${money(squadB.totalUsdc)} in ONE tx (${squadB.txBytes} bytes)`,
        );
      })();
    }
    if (
      msg.type === 'event' &&
      msg.event?.seq === 1 &&
      msg.event.type === 'card' &&
      buys &&
      !sell
    ) {
      // After the 8' card: sell the "Man United to score" leg.
      sell = buys.then(async () => {
        const minute = currentMinute;
        const r = await sellSquadLeg(squadA!.squad, SELL_LEG, { user: userA, log });
        sold = { usdc: r.usdc, shares: r.shares };
        log(`sold leg ${SELL_LEG + 1} (#3 YES): ${r.shares.toFixed(3)} sh for ${money(r.usdc)}`);
        // Record once the bot has seen LegSold.
        for (let i = 0; i < 20; i++) {
          const v = (await (
            await fetch(`${BOT}/squads/${squadA!.squad.toBase58()}`)
          ).json()) as SquadMessage;
          if (v.legs?.[SELL_LEG]?.status === 'sold') {
            record(v, `sold leg 2 (+${money(r.usdc)})`, minute);
            break;
          }
          await sleep(500);
        }
      });
    }
  });

  const code = await oracleDone;
  log(`oracle finished (exit ${code})`);
  await buys;
  await sell;
  ws.close();

  await sleep(4_000); // keeper resolves NO markets at full time
  log('resolve-all');
  await resolveAll(ref, (m) => log(m));
  await sleep(2_000);
  if (lastA) record(lastA);

  log('claim_squad');
  const claimA = await claimSquad(squadA!.squad, { user: userA });
  log(`squad A claimed ${money(claimA.payout)} (${claimA.signature})`);
  const claimB = await claimSquad(squadB!.squad, { user: userB });
  log(`squad B claimed ${money(claimB.payout)} (${claimB.signature})`);

  // Wait for the bot to see both SquadSettled events.
  let board: {
    rank: number;
    squad: string;
    owner: string;
    status: string;
    totalStake: number;
    value: number;
    pnlPct: number;
  }[] = [];
  for (let i = 0; i < 30; i++) {
    board = (
      (await (await fetch(`${BOT}/leaderboard?match=${MATCH}`)).json()) as { squads: typeof board }
    ).squads;
    if (board.length >= 2 && board.every((s) => s.status === 'settled')) break;
    await sleep(1_000);
  }
  const finalA = (await (
    await fetch(`${BOT}/squads/${squadA!.squad.toBase58()}`)
  ).json()) as SquadMessage;
  record(finalA, 'claimed');
  stopChildren();
  const endA = await balanceA();

  // ---- report
  console.log(
    `\nSquad A timeline (${squadA!.squad.toBase58()}, stake ${money(squadA!.totalUsdc)})`,
  );
  printTable([
    ['Minute', 'Event', 'Mark value', 'P&L%'],
    ...[...timeline.values()].map((r) => [`${r.minute}'`, r.event, money(r.value), pct(r.pnl)]),
  ]);

  const p = program(userA);
  const onchain = await p.account.squad.fetch(squadA!.squad);
  const rows: string[][] = [['Leg', 'Market', 'Side', 'Shares', 'Cost', 'Outcome', 'Returned']];
  let totalReturned = 0;
  for (const [i, leg] of onchain.legs.entries()) {
    const m = await p.account.market.fetch(leg.market);
    const def = LIV_MUN_MARKETS.find((d) => d.marketId === m.marketId)!;
    const side = leg.side === 0 ? 'YES' : 'NO';
    const status = Object.keys(m.status)[0];
    let outcome: string;
    let returned: number;
    if (leg.sold) {
      outcome = 'sold';
      returned = fromUnits(BigInt(leg.soldUsdc.toString()));
    } else {
      const won = (status === 'resolvedYes') === (leg.side === 0);
      outcome = `${won ? 'won' : 'lost'} (${status === 'resolvedYes' ? 'YES' : 'NO'} at ${m.resolvedMinute}')`;
      returned = won ? fromUnits(BigInt(leg.shares.toString())) : 0;
    }
    totalReturned += returned;
    rows.push([
      String(i + 1),
      `#${m.marketId} ${marketLabel(def, ref)}`,
      side,
      fromUnits(BigInt(leg.shares.toString())).toFixed(3),
      money(fromUnits(BigInt(leg.costUsdc.toString()))),
      outcome,
      money(returned),
    ]);
  }
  console.log('\nSquad A legs');
  printTable(rows);

  const stake = squadA!.totalUsdc;
  const squadPnl = totalReturned - stake;
  console.log(`\n  claim_squad payout  ${money(claimA.payout)}`);
  console.log(`  leg sale            ${money(sold?.usdc ?? 0)}`);
  console.log(`  total returned      ${money(totalReturned)}  vs stake ${money(stake)}`);
  console.log(
    `  squad P&L           ${squadPnl >= 0 ? '+' : ''}${squadPnl.toFixed(2)} (${pct((squadPnl / stake) * 100)})`,
  );

  console.log(`\nLeaderboard (${ref.label})`);
  printTable([
    ['Rank', 'Squad', 'Owner', 'Stake', 'Final value', 'P&L%'],
    ...board.map((s) => [
      String(s.rank),
      `${s.squad.slice(0, 8)}…`,
      s.owner === userA.publicKey.toBase58()
        ? 'test-user'
        : s.owner === userB.publicKey.toBase58()
          ? 'test-user-2'
          : `${s.owner.slice(0, 8)}…`,
      money(s.totalStake),
      money(s.value),
      pct(s.pnlPct),
    ]),
  ]);

  const delta = endA - startA;
  console.log(
    `\n  test-user pUSDC  ${startA.toFixed(2)} -> ${endA.toFixed(2)} (${delta >= 0 ? '+' : ''}${delta.toFixed(2)})  vs squad P&L ${squadPnl >= 0 ? '+' : ''}${squadPnl.toFixed(2)}  ${Math.abs(delta - squadPnl) < 0.005 ? 'MATCH' : 'MISMATCH'}`,
  );
  process.exit(Math.abs(delta - squadPnl) < 0.005 ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  for (const l of (err as { logs?: string[] }).logs ?? []) console.error(`  ${l}`);
  stopChildren();
  process.exit(1);
});
