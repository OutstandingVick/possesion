// Runs after program.test.ts on the same validator (house initialised with testKey('house'/'oracle'/'quoter')).
import { before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Keypair, PublicKey } from '@solana/web3.js';
import {
  TOKEN_PROGRAM_ID,
  getAccount,
  getOrCreateAssociatedTokenAccount,
  mintTo,
} from '@solana/spl-token';
import { toUnits, type QuoteFields } from '@possession/shared';
import {
  BN,
  buildIngestTx,
  buildTradeTx,
  enumArg,
  getProgram,
  housePdas,
  marketPda,
  marketStatusName,
  matchStatePda,
  onchainMatchId,
  positionPda,
  signEvent,
  signQuote,
  statusArg,
  type SignableEvent,
} from '@possession/shared/client';
import { expectReject, fund, localConnection, testKey } from './helpers.js';

const conn = localConnection();
const house = testKey('house');
const oracle = testKey('oracle');
const quoter = testKey('quoter');
const user = Keypair.generate();
const other = Keypair.generate();
const intruder = Keypair.generate();

const asHouse = getProgram(conn, house);
const asOracle = getProgram(conn, oracle);
const asUser = getProgram(conn, user);
const asIntruder = getProgram(conn, intruder);
const programId = asHouse.programId;

const matchId = onchainMatchId('TRADE-TEST', String(Date.now()));
const matchState = matchStatePda(programId, matchId);
const m1 = marketPda(programId, matchState, 1); // total goals >= 2
const m2 = marketPda(programId, matchState, 2); // home cards >= 1
const m3 = marketPda(programId, matchState, 3); // total corners >= 1, tiny liability cap

let usdcMint: PublicKey;
let userAta: PublicKey;
let seq = 0;

const now = () => BigInt(Math.floor(Date.now() / 1000));

function quote(over: Partial<QuoteFields> & Pick<QuoteFields, 'nonce'>, market = m1): QuoteFields {
  return {
    market: market.toBytes(),
    owner: user.publicKey.toBytes(),
    side: 'yes',
    action: 'buy',
    shares: toUnits(10),
    usdcAmount: toUnits(5),
    matchLastSeq: seq,
    expiresAt: now() + 30n,
    ...over,
  };
}

async function trade(fields: QuoteFields, opts: { signer?: Keypair; tamper?: boolean } = {}) {
  const signed = signQuote(opts.signer ?? quoter, fields);
  if (opts.tamper) signed.signature.set([(signed.signature[0] ?? 0) ^ 0xff], 0);
  const tx = await buildTradeTx(asUser, signed, {
    matchState,
    market: new PublicKey(fields.market),
    owner: user.publicKey,
    usdcMint,
    ownerTokenAccount: userAta,
    tokenProgram: TOKEN_PROGRAM_ID,
  });
  return asUser.provider.sendAndConfirm!(tx, []);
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

const balance = async () => (await getAccount(conn, userAta)).amount;
const position = (market: PublicKey) =>
  asUser.account.position.fetch(positionPda(programId, market, user.publicKey));
const market = (pda: PublicKey) => asUser.account.market.fetch(pda);
const resolve = (pda: PublicKey) =>
  asHouse.methods.resolveMarket().accountsPartial({ matchState, market: pda }).rpc();
const claim = (pda: PublicKey) =>
  asUser.methods
    .claim()
    .accountsPartial({
      owner: user.publicKey,
      market: pda,
      ownerTokenAccount: userAta,
      usdcMint,
      tokenProgram: TOKEN_PROGRAM_ID,
    })
    .rpc();

function createMarket(
  id: number,
  stat: 'goals' | 'cards' | 'corners',
  scope: 'total' | 'home',
  threshold: number,
  maxLiability: number,
  as = asHouse,
  authority = house.publicKey,
) {
  return as.methods
    .createMarket(
      id,
      enumArg(stat),
      enumArg(scope),
      threshold,
      new BN(toUnits(maxLiability).toString()),
    )
    .accountsPartial({ authority, matchState })
    .rpc();
}

describe('markets: signed quotes, resolution and claims (localnet)', () => {
  before(async () => {
    await fund(conn, user.publicKey, other.publicKey, intruder.publicKey);
    const cfg = await asHouse.account.houseConfig.fetch(housePdas(programId).houseConfig);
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
    await mintTo(conn, house, usdcMint, houseAta.address, house, toUnits(10_000));
    await asHouse.methods
      .fundVault(new BN(toUnits(10_000).toString()))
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
  });

  test('create_market is house-authority only', async () => {
    await expectReject(
      () => createMarket(1, 'goals', 'total', 2, 1_000, asIntruder, intruder.publicKey),
      /ConstraintHasOne|has one/i,
    );
    await createMarket(1, 'goals', 'total', 2, 1_000);
    await createMarket(2, 'cards', 'home', 1, 1_000);
    await createMarket(3, 'corners', 'total', 1, 5);
    assert.equal(marketStatusName((await market(m1)).status), 'open');
  });

  test('set_quote_signer is house-authority only', async () => {
    await expectReject(
      () =>
        asIntruder.methods
          .setQuoteSigner(intruder.publicKey)
          .accountsPartial({ authority: intruder.publicKey })
          .rpc(),
      /ConstraintHasOne|has one/i,
    );
    await asHouse.methods
      .setQuoteSigner(quoter.publicKey)
      .accountsPartial({ authority: house.publicKey })
      .rpc();
  });

  test('trading is rejected before kickoff', async () => {
    await expectReject(() => trade(quote({ nonce: 1n })), /MatchNotLive/);
    await asOracle.methods
      .setStatus(statusArg('live'))
      .accountsPartial({ oracle: oracle.publicKey, matchState })
      .rpc();
  });

  test('valid quote fills', async () => {
    const before = await balance();
    await trade(quote({ nonce: 1n }));
    assert.equal(before - (await balance()), toUnits(5));
    const p = await position(m1);
    assert.equal(p.yesShares.toString(), toUnits(10).toString());
    assert.equal(p.nonce.toString(), '1');
    const m = await market(m1);
    assert.equal(m.yesSharesOutstanding.toString(), toUnits(10).toString());
    assert.equal(m.netCollected.toString(), toUnits(5).toString());
  });

  test('forged quote signature is rejected', async () => {
    await expectReject(
      () => trade(quote({ nonce: 2n }), { tamper: true }),
      /Instruction 0: custom program error: 0x2/,
    );
  });

  test('quote signed by the wrong key is rejected', async () => {
    await expectReject(() => trade(quote({ nonce: 2n }), { signer: intruder }), /WrongQuoteSigner/);
  });

  test('expired quote is rejected', async () => {
    await expectReject(() => trade(quote({ nonce: 2n, expiresAt: now() - 120n })), /QuoteExpired/);
  });

  test('owner mismatch is rejected', async () => {
    await expectReject(
      () => trade(quote({ nonce: 2n, owner: other.publicKey.toBytes() })),
      /QuoteOwnerMismatch/,
    );
  });

  test('replayed nonce is rejected', async () => {
    await expectReject(() => trade(quote({ nonce: 1n })), /InvalidNonce/);
  });

  test('selling more than held is rejected', async () => {
    await expectReject(
      () =>
        trade(quote({ nonce: 2n, action: 'sell', shares: toUnits(11), usdcAmount: toUnits(1) })),
      /InsufficientShares/,
    );
  });

  test('partial sell pays out and reduces shares', async () => {
    const before = await balance();
    await trade(quote({ nonce: 2n, action: 'sell', shares: toUnits(4), usdcAmount: toUnits(2) }));
    assert.equal((await balance()) - before, toUnits(2));
    assert.equal((await position(m1)).yesShares.toString(), toUnits(6).toString());
  });

  test('max_liability breach is rejected', async () => {
    // 100 shares for 10 pUSDC => worst case 100 - 10 = 90 > cap 5
    await expectReject(
      () => trade(quote({ nonce: 1n, shares: toUnits(100), usdcAmount: toUnits(10) }, m3)),
      /LiabilityExceeded/,
    );
  });

  test('buy YES on home cards >= 1 before the card', async () => {
    await trade(quote({ nonce: 1n, shares: toUnits(20), usdcAmount: toUnits(8) }, m2));
  });

  test('quote priced before a new event is rejected as stale', async () => {
    const stale = quote({ nonce: 3n }); // bound to current seq
    await ingest({ minute: 12, type: 'card', team: 'home' });
    await expectReject(() => trade(stale), /StaleQuote/);
  });

  test('early ResolvedYes once the threshold is hit mid-match', async () => {
    await resolve(m2);
    const m = await market(m2);
    assert.equal(marketStatusName(m.status), 'resolvedYes');
    assert.equal(m.resolvedMinute, 12);
  });

  test('NO cannot resolve before full time', async () => {
    await expectReject(() => resolve(m1), /NotResolvable/);
  });

  test('trading a resolved market is rejected', async () => {
    await expectReject(() => trade(quote({ nonce: 2n }, m2)), /MarketNotOpen/);
  });

  test('claim pays 1 pUSDC per winning share; double claim rejected', async () => {
    const before = await balance();
    await claim(m2);
    assert.equal((await balance()) - before, toUnits(20));
    await expectReject(() => claim(m2), /NothingToClaim/);
  });

  test('ResolvedNo at full time; losing side has nothing to claim', async () => {
    await asOracle.methods
      .setStatus(statusArg('fullTime'))
      .accountsPartial({ oracle: oracle.publicKey, matchState })
      .rpc();
    await resolve(m1);
    const m = await market(m1);
    assert.equal(marketStatusName(m.status), 'resolvedNo');
    assert.equal(m.resolvedMinute, 90);
    await expectReject(() => claim(m1), /NothingToClaim/);
  });
});
