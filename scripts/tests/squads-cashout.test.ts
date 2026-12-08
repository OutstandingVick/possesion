// Whole-slip cash out on localnet: cashout_squad sells every open pick in one v0 transaction.
// Runs after program.test.ts (house initialised with testKey('house'/'oracle'/'quoter')).
import { before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  type AddressLookupTableAccount,
  Ed25519Program,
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
import {
  toUnits,
  type CashoutQuoteFields,
  type QuoteFields,
  type Side,
  type SquadQuoteFields,
} from '@possession/shared';
import {
  BN,
  buildIngestTx,
  buildV0Tx,
  buySquadIx,
  cashoutQuoteArg,
  cashoutSquadIx,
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
  signCashoutQuote,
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
const matchId = onchainMatchId('CASHOUT-TEST', run);
const matchState = matchStatePda(programId, matchId);
// 1 goals>=1 · 2 goals>=3 · 3 cards>=1 · 4 corners>=1 · 5 sot>=1
const M = [0, 1, 2, 3, 4, 5].map((id) => marketPda(programId, matchState, id));

let usdcMint: PublicKey;
let userAta: PublicKey;
let alt: AddressLookupTableAccount;
let seq = 0;
let nextSquadId = 1;

const now = () => BigInt(Math.floor(Date.now() / 1000));
const balance = async (ata = userAta) => (await getAccount(conn, ata)).amount;
const accounts = () => ({
  owner: user.publicKey,
  usdcMint,
  ownerTokenAccount: userAta,
  tokenProgram: TOKEN_PROGRAM_ID,
});
const squadOf = (id: number) => squadPda(programId, matchState, user.publicKey, id);
const fetchSquad = (id: number) => asUser.account.squad.fetch(squadOf(id));

async function send(ixs: TransactionInstruction[]) {
  const { blockhash } = await conn.getLatestBlockhash();
  const tx = buildV0Tx(user.publicKey, blockhash, ixs, [alt]);
  tx.sign([user]);
  const size = txSize(tx);
  const sig = await conn.sendTransaction(tx, { skipPreflight: false });
  const res = await conn.confirmTransaction(sig, 'confirmed');
  if (res.value.err) throw new Error(`tx failed: ${JSON.stringify(res.value.err)}`);
  return { sig, size };
}

type LegSpec = [market: PublicKey, side: Side, shares: number, usdc: number];

/** Buy a slip; returns its id. */
async function buy(legs: LegSpec[]): Promise<number> {
  const q = legs.map(([market, side, shares, usdc]) => ({
    market: market.toBytes(),
    side,
    shares: toUnits(shares),
    usdcAmount: toUnits(usdc),
  }));
  const fields: SquadQuoteFields = {
    owner: user.publicKey.toBytes(),
    matchState: matchState.toBytes(),
    squadId: nextSquadId++,
    legs: q,
    totalUsdc: q.reduce((s, l) => s + l.usdcAmount, 0n),
    matchLastSeq: seq,
    expiresAt: now() + 30n,
    nonce: 1n,
  };
  await send([
    squadVerifyIx(signSquadQuote(quoter, fields)),
    await buySquadIx(asUser, fields, accounts()),
  ]);
  return fields.squadId;
}

/** A cash-out quote for `legIndexes` of a slip, paying `usdc[i]` each. */
async function cashoutQuote(
  squadId: number,
  picks: [legIndex: number, usdc: number][],
  over: Partial<CashoutQuoteFields> = {},
): Promise<CashoutQuoteFields> {
  const s = await fetchSquad(squadId);
  const legs = picks.map(([legIndex, usdc]) => {
    const leg = s.legs[legIndex]!;
    return {
      legIndex,
      market: leg.market.toBytes(),
      shares: BigInt(leg.shares.toString()),
      usdcAmount: toUnits(usdc),
    };
  });
  return {
    owner: user.publicKey.toBytes(),
    squad: squadOf(squadId).toBytes(),
    legs,
    totalUsdc: legs.reduce((sum, l) => sum + l.usdcAmount, 0n),
    matchLastSeq: seq,
    expiresAt: now() + 30n,
    nonce: BigInt(Date.now()),
    ...over,
  };
}

async function cashout(
  fields: CashoutQuoteFields,
  opts: { signer?: Keypair; tamper?: boolean } = {},
) {
  const signed = signCashoutQuote(opts.signer ?? quoter, fields);
  if (opts.tamper) signed.signature.set([(signed.signature[0] ?? 0) ^ 0xff], 0);
  const ix = await cashoutSquadIx(asUser, fields, { ...accounts(), matchState });
  return send([squadVerifyIx(signed), ix]);
}

/** Borsh bytes of a CashoutQuote with no legs (the shared encoder refuses to build one). */
function emptyCashoutBytes(f: CashoutQuoteFields): Uint8Array {
  const out = new Uint8Array(96);
  const v = new DataView(out.buffer);
  out.set(f.owner, 0);
  out.set(f.squad, 32);
  v.setUint32(64, 0, true);
  v.setBigUint64(68, f.totalUsdc, true);
  v.setUint32(76, f.matchLastSeq, true);
  v.setBigInt64(80, f.expiresAt, true);
  v.setBigUint64(88, f.nonce, true);
  return out;
}

async function sellLeg(squadId: number, legIndex: number, usdc: number) {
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

async function claim(squadId: number) {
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

const resolve = (market: PublicKey) =>
  asHouse.methods.resolveMarket().accountsPartial({ matchState, market }).rpc();

const outstanding = async (m: PublicKey) => {
  const a = await asUser.account.market.fetch(m);
  return [a.yesSharesOutstanding.toString(), a.noSharesOutstanding.toString()];
};

describe('squads: one-tx cash out of the whole slip (localnet)', () => {
  before(async () => {
    await fund(conn, user.publicKey, intruder.publicKey);
    await asHouse.methods
      .setQuoteSigner(quoter.publicKey)
      .accountsPartial({ authority: house.publicKey })
      .rpc();
    usdcMint = (await asHouse.account.houseConfig.fetch(houseConfig)).usdcMint;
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
    await asHouse.methods
      .initMatch([...matchId])
      .accountsPartial({ authority: house.publicKey })
      .rpc();
    const stats = [
      [1, 'goals', 1],
      [2, 'goals', 3],
      [3, 'cards', 1],
      [4, 'corners', 1],
      [5, 'shotsOnTarget', 1],
    ] as const;
    for (const [id, stat, threshold] of stats) {
      await asHouse.methods
        .createMarket(
          id,
          enumArg(stat),
          enumArg('total'),
          threshold,
          new BN(toUnits(5_000).toString()),
        )
        .accountsPartial({ authority: house.publicKey, matchState })
        .rpc();
    }
    await asOracle.methods
      .setStatus(statusArg('live'))
      .accountsPartial({ oracle: oracle.publicKey, matchState })
      .rpc();
    ({ table: alt } = await ensureAlt(
      conn,
      house,
      squadLookupAddresses(programId, {
        houseConfig,
        vault,
        usdcMint,
        tokenProgram: TOKEN_PROGRAM_ID,
        matchState,
        markets: M.slice(1),
      }),
    ));
  });

  let full: number;
  test('cashes out 5 open picks in one transaction with one transfer', async () => {
    full = await buy([
      [M[1]!, 'yes', 30, 20],
      [M[2]!, 'yes', 60, 20],
      [M[3]!, 'no', 25, 20],
      [M[4]!, 'yes', 40, 20],
      [M[5]!, 'no', 35, 20],
    ]);
    const before = await balance();
    const vaultBefore = await balance(vault);
    const q = await cashoutQuote(full, [
      [0, 18],
      [1, 9.5],
      [2, 21.25],
      [3, 17],
      [4, 22],
    ]);
    const { size } = await cashout(q);
    console.log(`    5-leg cashout_squad tx: ${size} bytes`);
    assert.ok(size <= 1232);
    assert.equal(await balance(), before + toUnits(87.75));
    assert.equal(await balance(vault), vaultBefore - toUnits(87.75));
    const s = await fetchSquad(full);
    assert.ok(s.legs.every((l) => l.sold));
    assert.deepEqual(
      s.legs.map((l) => l.soldUsdc.toString()),
      ['18000000', '9500000', '21250000', '17000000', '22000000'],
    );
    assert.equal(squadStatusName(s.status), 'active');
    assert.deepEqual(await outstanding(M[1]!), ['0', '0']);
    assert.deepEqual(await outstanding(M[3]!), ['0', '0']);
  });

  let small: number;
  test('forged, expired, stale-seq and owner-mismatch quotes are rejected', async () => {
    small = await buy([
      [M[1]!, 'yes', 10, 5],
      [M[2]!, 'no', 10, 5],
    ]);
    const picks: [number, number][] = [
      [0, 4],
      [1, 4],
    ];
    await expectReject(
      async () => cashout(await cashoutQuote(small, picks), { tamper: true }),
      /0x2|custom program error/,
    );
    await expectReject(
      async () => cashout(await cashoutQuote(small, picks), { signer: intruder }),
      /WrongQuoteSigner/,
    );
    await expectReject(
      async () => cashout(await cashoutQuote(small, picks, { expiresAt: now() - 5n })),
      /QuoteExpired/,
    );
    await expectReject(
      async () => cashout(await cashoutQuote(small, picks, { matchLastSeq: seq + 1 })),
      /StaleQuote/,
    );
    await expectReject(
      async () =>
        cashout(await cashoutQuote(small, picks, { owner: intruder.publicKey.toBytes() })),
      /QuoteOwnerMismatch/,
    );
    await expectReject(
      async () => cashout(await cashoutQuote(small, picks, { totalUsdc: toUnits(100) })),
      /TotalMismatch/,
    );
    await expectReject(
      async () =>
        cashout(
          await cashoutQuote(small, [
            [0, 4],
            [0, 4],
          ]),
        ),
      /DuplicateCashoutLeg/,
    );
    const partial = await cashoutQuote(small, [[0, 4]]);
    partial.legs[0]!.shares = toUnits(1);
    await expectReject(() => cashout(partial), /LegQuoteMismatch/);
    // Quote for one slip, accounts for another.
    const other = await cashoutQuote(small, picks, { squad: squadOf(full).toBytes() });
    await expectReject(() => cashout(other), /LegAlreadySold|QuoteSquadMismatch/);
  });

  test('a second cash out of the same picks is rejected', async () => {
    const q = await cashoutQuote(small, [
      [0, 4],
      [1, 4],
    ]);
    const before = await balance();
    await cashout(q);
    assert.equal(await balance(), before + toUnits(8));
    await expectReject(() => cashout(q), /LegAlreadySold/);
  });

  let mixed: number;
  test('mixed slip: only open picks are sold; sold and resolved picks are refused', async () => {
    mixed = await buy([
      [M[1]!, 'yes', 30, 20], // resolves YES (goal) before the cash out: stays, pays at full time
      [M[2]!, 'yes', 60, 20], // open
      [M[3]!, 'no', 25, 20], // open
      [M[4]!, 'yes', 40, 20], // sold with sell_leg first
      [M[5]!, 'no', 35, 20], // open
    ]);
    await sellLeg(mixed, 3, 18.5);
    await ingest({ minute: 30, type: 'goal', team: 'home' });
    await resolve(M[1]!);

    await expectReject(async () => cashout(await cashoutQuote(mixed, [[0, 29]])), /MarketNotOpen/);
    await expectReject(async () => cashout(await cashoutQuote(mixed, [[3, 18]])), /LegAlreadySold/);

    const before = await balance();
    await cashout(
      await cashoutQuote(mixed, [
        [1, 7],
        [2, 19],
        [4, 24],
      ]),
    );
    assert.equal(await balance(), before + toUnits(50));
    const s = await fetchSquad(mixed);
    assert.deepEqual(
      s.legs.map((l) => l.sold),
      [false, true, true, true, true],
    );

    // Nothing left to sell: an empty quote fails with a clear error.
    const f = await cashoutQuote(mixed, [[1, 0]]);
    f.legs = [];
    f.totalUsdc = 0n;
    const message = emptyCashoutBytes(f);
    const ix = await asUser.methods
      .cashoutSquad(cashoutQuoteArg(f))
      .accountsPartial({ ...accounts(), matchState, squad: squadOf(mixed) })
      .instruction();
    await expectReject(
      () =>
        send([
          Ed25519Program.createInstructionWithPrivateKey({ privateKey: quoter.secretKey, message }),
          ix,
        ]),
      /NothingToCashOut/,
    );
  });

  test('claim_squad after a cash out pays only the resolved winning picks', async () => {
    await asOracle.methods
      .setStatus(statusArg('fullTime'))
      .accountsPartial({ oracle: oracle.publicKey, matchState })
      .rpc();
    for (const m of M.slice(2)) await resolve(m);
    // Cash out is closed once the match is over.
    await expectReject(async () => cashout(await cashoutQuote(mixed, [[0, 29]])), /MatchNotLive/);

    let before = await balance();
    await claim(mixed);
    assert.equal(await balance(), before + toUnits(30), 'only leg 0 (30 YES shares) pays');
    assert.equal(squadStatusName((await fetchSquad(mixed)).status), 'settled');

    before = await balance();
    await claim(full);
    assert.equal(await balance(), before, 'a fully cashed-out slip claims nothing');
    assert.equal(squadStatusName((await fetchSquad(full)).status), 'settled');
  });
});
