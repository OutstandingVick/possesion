// Squads on localnet: single-tx multi-leg buy (v0 + ALT), leg sells, claim_squad.
// Runs after program.test.ts (house initialised with testKey('house'/'oracle'/'quoter')).
import { before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  type AddressLookupTableAccount,
  Keypair,
  PublicKey,
  type TransactionInstruction,
} from '@solana/web3.js';
import {
  TOKEN_PROGRAM_ID,
  getAccount,
  getOrCreateAssociatedTokenAccount,
  mintTo,
} from '@solana/spl-token';
import { toUnits, type QuoteFields, type Side, type SquadQuoteFields } from '@possession/shared';
import {
  BN,
  buildIngestTx,
  buildV0Tx,
  buySquadIx,
  claimSquadIx,
  enumArg,
  getProgram,
  housePdas,
  marketPda,
  matchStatePda,
  onchainMatchId,
  quoteArg,
  quoteVerifyIx,
  sellLegIx,
  signEvent,
  signQuote,
  signSquadQuote,
  squadLookupAddresses,
  squadPda,
  squadStatusName,
  squadVerifyIx,
  statusArg,
  txSize,
  type SignableEvent,
} from '@possession/shared/client';
import { ensureAlt } from '../lib/alt.js';
import { expectReject, fund, localConnection, testKey } from './helpers.js';

const conn = localConnection();
const house = testKey('house');
const oracle = testKey('oracle');
const quoter = testKey('quoter');
const user = Keypair.generate();
const intruder = Keypair.generate();

const asHouse = getProgram(conn, house);
const asOracle = getProgram(conn, oracle);
const asUser = getProgram(conn, user);
const programId = asHouse.programId;
const { houseConfig, vault } = housePdas(programId);

const run = String(Date.now());
const matchId = onchainMatchId('SQUAD-TEST', run);
const matchState = matchStatePda(programId, matchId);
const otherMatchId = onchainMatchId('SQUAD-OTHER', run);
const otherMatch = matchStatePda(programId, otherMatchId);
const mk = (id: number) => marketPda(programId, matchState, id);
// 1 total goals>=1 · 2 total goals>=3 · 3 total cards>=1 · 4 total corners>=1 · 5 total sot>=1 · 6 tiny cap
const M = [0, 1, 2, 3, 4, 5, 6].map(mk);
const foreign = marketPda(programId, otherMatch, 1);

let usdcMint: PublicKey;
let userAta: PublicKey;
let alt: AddressLookupTableAccount;
let seq = 0;
let nextSquadId = 1;

const now = () => BigInt(Math.floor(Date.now() / 1000));
const balance = async (ata = userAta) => (await getAccount(conn, ata)).amount;

type LegSpec = [market: PublicKey, side: Side, shares: number, usdc: number];

function squadQuote(legs: LegSpec[], over: Partial<SquadQuoteFields> = {}): SquadQuoteFields {
  const q = legs.map(([market, side, shares, usdc]) => ({
    market: market.toBytes(),
    side,
    shares: toUnits(shares),
    usdcAmount: toUnits(usdc),
  }));
  return {
    owner: user.publicKey.toBytes(),
    matchState: matchState.toBytes(),
    squadId: nextSquadId++,
    legs: q,
    totalUsdc: q.reduce((s, l) => s + l.usdcAmount, 0n),
    matchLastSeq: seq,
    expiresAt: now() + 30n,
    nonce: 1n,
    ...over,
  };
}

async function send(ixs: TransactionInstruction[]) {
  const { blockhash } = await conn.getLatestBlockhash();
  const tx = buildV0Tx(user.publicKey, blockhash, ixs, [alt]);
  tx.sign([user]);
  const size = txSize(tx);
  const sig = await conn.sendTransaction(tx, { skipPreflight: false });
  const res = await conn.confirmTransaction(sig, 'confirmed');
  if (res.value.err) throw new Error(`tx failed: ${JSON.stringify(res.value.err)}`);
  return { sig, size, tx };
}

const accounts = () => ({
  owner: user.publicKey,
  usdcMint,
  ownerTokenAccount: userAta,
  tokenProgram: TOKEN_PROGRAM_ID,
});

async function buySquad(
  fields: SquadQuoteFields,
  opts: { signer?: Keypair; tamper?: boolean; marketsOverride?: PublicKey[] } = {},
) {
  const signed = signSquadQuote(opts.signer ?? quoter, fields);
  if (opts.tamper) signed.signature.set([(signed.signature[0] ?? 0) ^ 0xff], 0);
  const ix = await buySquadIx(asUser, fields, accounts());
  if (opts.marketsOverride) {
    const n = fields.legs.length;
    ix.keys.splice(
      ix.keys.length - n,
      n,
      ...opts.marketsOverride.map((pubkey) => ({ pubkey, isSigner: false, isWritable: true })),
    );
  }
  return send([squadVerifyIx(signed), ix]);
}

const squadOf = (squadId: number) => squadPda(programId, matchState, user.publicKey, squadId);
const fetchSquad = (squadId: number) => asUser.account.squad.fetch(squadOf(squadId));

async function sellLeg(
  squadId: number,
  legIndex: number,
  usdc: number,
  over: Partial<QuoteFields> = {},
) {
  const s = await fetchSquad(squadId);
  const leg = s.legs[legIndex]!;
  const fields: QuoteFields = {
    market: leg.market.toBytes(),
    owner: user.publicKey.toBytes(),
    side: leg.side === 0 ? 'yes' : 'no',
    action: 'sell',
    shares: BigInt(leg.shares.toString()),
    usdcAmount: toUnits(usdc),
    matchLastSeq: seq,
    expiresAt: now() + 30n,
    nonce: 1n,
    ...over,
  };
  const ix = await sellLegIx(asUser, quoteArg(fields), {
    ...accounts(),
    squad: squadOf(squadId),
    matchState,
    market: leg.market,
    legIndex,
  });
  return send([quoteVerifyIx(signQuote(quoter, fields)), ix]);
}

async function claimSquad(squadId: number) {
  const s = await fetchSquad(squadId);
  const ix = await claimSquadIx(asUser, {
    ...accounts(),
    squad: squadOf(squadId),
    markets: s.legs.map((l) => l.market),
  });
  return send([ix]);
}

async function ingest(ev: Omit<SignableEvent, 'seq'>) {
  const event = { ...ev, seq: seq + 1 };
  const tx = await buildIngestTx(
    asOracle,
    oracle.publicKey,
    matchId,
    event,
    signEvent(oracle, matchId, event),
  );
  await asOracle.provider.sendAndConfirm!(tx, []);
  seq = event.seq;
}

const createMarket = (
  state: PublicKey,
  id: number,
  stat: 'goals' | 'cards' | 'corners' | 'shotsOnTarget',
  threshold: number,
  cap: number,
) =>
  asHouse.methods
    .createMarket(id, enumArg(stat), enumArg('total'), threshold, new BN(toUnits(cap).toString()))
    .accountsPartial({ authority: house.publicKey, matchState: state })
    .rpc();

describe('squads: single-tx multi-leg buy, leg sells, claim (localnet)', () => {
  before(async () => {
    await fund(conn, user.publicKey, intruder.publicKey);
    // Earlier test files may have rotated the quote signer; pin it to the shared test quoter.
    await asHouse.methods
      .setQuoteSigner(quoter.publicKey)
      .accountsPartial({ authority: house.publicKey })
      .rpc();
    const cfg = await asHouse.account.houseConfig.fetch(houseConfig);
    usdcMint = cfg.usdcMint;
    userAta = (await getOrCreateAssociatedTokenAccount(conn, house, usdcMint, user.publicKey))
      .address;
    await mintTo(conn, house, usdcMint, userAta, house, toUnits(1_000));
    const houseAta = await getOrCreateAssociatedTokenAccount(
      conn,
      house,
      usdcMint,
      house.publicKey,
    );
    await mintTo(conn, house, usdcMint, houseAta.address, house, toUnits(5_000));
    await asHouse.methods
      .fundVault(new BN(toUnits(5_000).toString()))
      .accountsPartial({
        funder: house.publicKey,
        funderTokenAccount: houseAta.address,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc();
    for (const id of [matchId, otherMatchId]) {
      await asHouse.methods
        .initMatch([...id])
        .accountsPartial({ authority: house.publicKey })
        .rpc();
    }
    await createMarket(matchState, 1, 'goals', 1, 1_000);
    await createMarket(matchState, 2, 'goals', 3, 1_000);
    await createMarket(matchState, 3, 'cards', 1, 1_000);
    await createMarket(matchState, 4, 'corners', 1, 1_000);
    await createMarket(matchState, 5, 'shotsOnTarget', 1, 1_000);
    await createMarket(matchState, 6, 'goals', 2, 1);
    await createMarket(otherMatch, 1, 'goals', 1, 1_000);
    for (const state of [matchState, otherMatch]) {
      await asOracle.methods
        .setStatus(statusArg('live'))
        .accountsPartial({ oracle: oracle.publicKey, matchState: state })
        .rpc();
    }
    ({ table: alt } = await ensureAlt(conn, house, [
      ...squadLookupAddresses(programId, {
        houseConfig,
        vault,
        usdcMint,
        tokenProgram: TOKEN_PROGRAM_ID,
        matchState,
        markets: M.slice(1),
      }),
      foreign,
    ]));
  });

  test('1-leg squad buys in one v0 transaction', async () => {
    const vaultBefore = await balance(vault);
    const fields = squadQuote([[M[1]!, 'yes', 10, 5]]);
    const { size } = await buySquad(fields);
    assert.ok(size <= 1232);
    const s = await fetchSquad(fields.squadId);
    assert.equal(s.legs.length, 1);
    assert.equal(s.totalStake.toString(), toUnits(5).toString());
    assert.equal(squadStatusName(s.status), 'active');
    assert.equal(await balance(vault), vaultBefore + toUnits(5));
  });

  let five: SquadQuoteFields;
  test('5-leg squad fits in one transaction with one pUSDC transfer', async () => {
    const before = await balance();
    five = squadQuote([
      [M[1]!, 'yes', 30, 20], // wins (goal)
      [M[2]!, 'yes', 60, 20], // loses
      [M[3]!, 'no', 25, 20], // wins (no cards)
      [M[4]!, 'yes', 40, 20], // sold mid-match
      [M[5]!, 'no', 35, 20], // wins (no shots on target)
    ]);
    const { size } = await buySquad(five);
    console.log(`    5-leg buy_squad tx: ${size} bytes`);
    assert.ok(size <= 1232);
    assert.equal(await balance(), before - toUnits(100));
    const s = await fetchSquad(five.squadId);
    assert.equal(s.legs.length, 5);
    assert.deepEqual(
      s.legs.map((l) => l.shares.toString()),
      ['30000000', '60000000', '25000000', '40000000', '35000000'],
    );
    const m2 = await asUser.account.market.fetch(M[2]!);
    assert.equal(m2.yesSharesOutstanding.toString(), toUnits(60).toString());
  });

  test('forged SquadQuote is rejected', async () => {
    await expectReject(
      () => buySquad(squadQuote([[M[1]!, 'yes', 1, 1]]), { tamper: true }),
      /0x2|custom program error/,
    );
    await expectReject(
      () => buySquad(squadQuote([[M[1]!, 'yes', 1, 1]]), { signer: intruder }),
      /WrongQuoteSigner|0x17a3|6019/,
    );
  });

  test('expired, stale-seq and replayed SquadQuotes are rejected', async () => {
    await expectReject(
      () => buySquad(squadQuote([[M[1]!, 'yes', 1, 1]], { expiresAt: now() - 5n })),
      /QuoteExpired|6024/,
    );
    await expectReject(
      () => buySquad(squadQuote([[M[1]!, 'yes', 1, 1]], { matchLastSeq: seq + 1 })),
      /StaleQuote|6025/,
    );
    // Replay: the exact same signed quote again — the squad PDA already exists.
    await expectReject(() => buySquad(five), /already in use|0x0/);
  });

  test('duplicate market+side is rejected', async () => {
    await expectReject(
      () =>
        buySquad(
          squadQuote([
            [M[1]!, 'yes', 1, 1],
            [M[1]!, 'yes', 2, 1],
          ]),
        ),
      /DuplicateLeg/,
    );
  });

  test('market from another match is rejected', async () => {
    await expectReject(() => buySquad(squadQuote([[foreign, 'yes', 1, 1]])), /WrongMatch/);
  });

  test('market accounts must match the legs', async () => {
    await expectReject(
      () => buySquad(squadQuote([[M[1]!, 'yes', 1, 1]]), { marketsOverride: [M[2]!] }),
      /MarketAccountMismatch/,
    );
  });

  test('leg liability breach is rejected', async () => {
    await expectReject(
      () =>
        buySquad(
          squadQuote([
            [M[1]!, 'yes', 1, 1],
            [M[6]!, 'yes', 10, 5],
          ]),
        ),
      /LiabilityExceeded/,
    );
  });

  test('sell_leg pays out and cannot be repeated', async () => {
    const before = await balance();
    await sellLeg(five.squadId, 3, 18.5);
    assert.equal(await balance(), before + toUnits(18.5));
    const s = await fetchSquad(five.squadId);
    assert.equal(s.legs[3]!.sold, true);
    assert.equal(s.legs[3]!.soldUsdc.toString(), toUnits(18.5).toString());
    assert.equal((await asUser.account.market.fetch(M[4]!)).yesSharesOutstanding.toString(), '0');
    await expectReject(() => sellLeg(five.squadId, 3, 18.5), /LegAlreadySold/);
  });

  test('sell_leg needs the full leg on its side', async () => {
    await expectReject(
      () => sellLeg(five.squadId, 0, 1, { shares: toUnits(1) }),
      /LegQuoteMismatch/,
    );
    await expectReject(() => sellLeg(five.squadId, 0, 1, { side: 'no' }), /LegQuoteMismatch/);
  });

  test('claim_squad is blocked until every unsold leg resolves', async () => {
    await expectReject(() => claimSquad(five.squadId), /MarketNotResolved/);
    await ingest({ minute: 10, type: 'goal', team: 'home' });
    await asHouse.methods.resolveMarket().accountsPartial({ matchState, market: M[1]! }).rpc();
    // Still blocked: markets 2, 3, 5 stay open until full time.
    await expectReject(() => claimSquad(five.squadId), /MarketNotResolved/);
    // A resolved market can no longer be bought.
    await expectReject(() => buySquad(squadQuote([[M[1]!, 'yes', 1, 1]])), /MarketNotOpen/);
  });

  test('payout: won + lost + sold legs, then double claim rejected', async () => {
    await asOracle.methods
      .setStatus(statusArg('fullTime'))
      .accountsPartial({ oracle: oracle.publicKey, matchState })
      .rpc();
    for (const m of M.slice(2)) {
      await asHouse.methods.resolveMarket().accountsPartial({ matchState, market: m }).rpc();
    }
    const before = await balance();
    await claimSquad(five.squadId);
    // Winners: leg0 YES on goals>=1 (30), leg2 NO on cards (25), leg4 NO on sot (35). Leg1 lost; leg3 sold.
    assert.equal(await balance(), before + toUnits(30 + 25 + 35));
    const s = await fetchSquad(five.squadId);
    assert.equal(squadStatusName(s.status), 'settled');
    await expectReject(() => claimSquad(five.squadId), /SquadSettled/);
  });
});
