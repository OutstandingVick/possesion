import { before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Keypair, PublicKey, Transaction } from '@solana/web3.js';
import { TOKEN_PROGRAM_ID, createMint } from '@solana/spl-token';
import {
  buildIngestTx,
  getProgram,
  housePdas,
  ingestEventIx,
  matchStatePda,
  onchainMatchId,
  signEvent,
  statusArg,
  statusName,
  type SignableEvent,
} from '@possession/shared/client';
import {
  BPF_LOADER_UPGRADEABLE,
  expectReject,
  fund,
  localConnection,
  testKey,
  upgradeAuthority,
} from './helpers.js';

const conn = localConnection();
const authority = upgradeAuthority();
const house = testKey('house');
const oracle = testKey('oracle');
const quoter = testKey('quoter');
const relayer = Keypair.generate();
const intruder = Keypair.generate();

const program = getProgram(conn, relayer);
const asHouse = getProgram(conn, house);
const asOracle = getProgram(conn, oracle);
const asIntruder = getProgram(conn, intruder);
const asAuthority = getProgram(conn, authority);

const matchId = onchainMatchId('TEST-MATCH', String(Date.now()));
const matchState = matchStatePda(program.programId, matchId);
const [programData] = PublicKey.findProgramAddressSync(
  [program.programId.toBuffer()],
  BPF_LOADER_UPGRADEABLE,
);

/** Sign `signedAs` with `signer`, submit `submitted` (defaults to the same event). */
async function ingest(
  submitted: SignableEvent,
  opts: { signer?: Keypair; signedAs?: SignableEvent; tamper?: (sig: Uint8Array) => void } = {},
) {
  const signed = signEvent(opts.signer ?? oracle, matchId, opts.signedAs ?? submitted);
  opts.tamper?.(signed.signature);
  const tx = await buildIngestTx(program, relayer.publicKey, matchId, submitted, signed);
  return program.provider.sendAndConfirm!(tx, []);
}

async function state() {
  return program.account.matchState.fetch(matchState);
}

const goalHome = (seq: number, minute: number): SignableEvent => ({
  seq,
  minute,
  type: 'goal',
  team: 'home',
});

describe('possession program (localnet)', () => {
  let usdcMint: PublicKey;

  before(async () => {
    await fund(
      conn,
      authority.publicKey,
      house.publicKey,
      oracle.publicKey,
      relayer.publicKey,
      intruder.publicKey,
    );
    usdcMint = await createMint(conn, house, house.publicKey, null, 6);
  });

  test('initialize_house rejects a signer that is not the upgrade authority', async () => {
    await expectReject(
      () =>
        asIntruder.methods
          .initializeHouse(house.publicKey, oracle.publicKey, quoter.publicKey)
          .accountsPartial({
            upgradeAuthority: intruder.publicKey,
            programData,
            usdcMint,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .rpc(),
      /NotUpgradeAuthority/,
    );
  });

  test('initialize_house succeeds for the upgrade authority', async () => {
    await asAuthority.methods
      .initializeHouse(house.publicKey, oracle.publicKey, quoter.publicKey)
      .accountsPartial({
        upgradeAuthority: authority.publicKey,
        programData,
        usdcMint,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc();
    const cfg = await program.account.houseConfig.fetch(housePdas(program.programId).houseConfig);
    assert.equal(cfg.authority.toBase58(), house.publicKey.toBase58());
    assert.equal(cfg.oraclePubkey.toBase58(), oracle.publicKey.toBase58());
    assert.equal(cfg.quoteSigner.toBase58(), quoter.publicKey.toBase58());
  });

  test('init_match is house-authority only', async () => {
    await expectReject(
      () =>
        asIntruder.methods
          .initMatch([...matchId])
          .accountsPartial({ authority: intruder.publicKey })
          .rpc(),
      /ConstraintHasOne|has one/i,
    );
    await asHouse.methods
      .initMatch([...matchId])
      .accountsPartial({ authority: house.publicKey })
      .rpc();
    const s = await state();
    assert.equal(statusName(s.status), 'scheduled');
    assert.equal(s.oracle.toBase58(), oracle.publicKey.toBase58());
  });

  test('events are rejected before kickoff', async () => {
    await expectReject(() => ingest(goalHome(1, 1)), /MatchNotLive/);
  });

  test('set_status requires the oracle signer', async () => {
    await expectReject(
      () =>
        asIntruder.methods
          .setStatus(statusArg('live'))
          .accountsPartial({ oracle: intruder.publicKey, matchState })
          .rpc(),
      /ConstraintHasOne|has one/i,
    );
    await asOracle.methods
      .setStatus(statusArg('live'))
      .accountsPartial({ oracle: oracle.publicKey, matchState })
      .rpc();
    assert.equal(statusName((await state()).status), 'live');
  });

  test('a valid signed event updates counts', async () => {
    await ingest({ seq: 1, minute: 8, type: 'card', team: 'away' });
    const s = await state();
    assert.equal(s.lastSeq, 1);
    assert.equal(s.minute, 8);
    assert.equal(s.away.cards, 1);
    assert.equal(s.home.goals, 0);
  });

  test('forged signature is rejected', async () => {
    // The Ed25519 precompile (instruction 0) fails with PrecompileError::InvalidSignature (0x2).
    await expectReject(
      () => ingest(goalHome(2, 10), { tamper: (sig) => sig.set([(sig[0] ?? 0) ^ 0xff], 0) }),
      /Instruction 0: custom program error: 0x2/,
    );
    assert.equal((await state()).lastSeq, 1);
  });

  test('signature from the wrong key is rejected', async () => {
    await expectReject(() => ingest(goalHome(2, 10), { signer: intruder }), /WrongOracleKey/);
  });

  test('event that differs from the signed message is rejected', async () => {
    await expectReject(
      () => ingest(goalHome(2, 10), { signedAs: goalHome(2, 11) }),
      /MessageMismatch/,
    );
  });

  test('ingest without an Ed25519 instruction is rejected', async () => {
    const tx = new Transaction().add(
      await ingestEventIx(program, relayer.publicKey, matchId, goalHome(2, 10)),
    );
    await expectReject(() => program.provider.sendAndConfirm!(tx, []), /MissingEd25519Instruction/);
  });

  test('replayed seq is rejected', async () => {
    await expectReject(
      () => ingest({ seq: 1, minute: 8, type: 'card', team: 'away' }),
      /InvalidSeq/,
    );
  });

  test('skipped seq is rejected', async () => {
    await expectReject(() => ingest(goalHome(3, 10)), /InvalidSeq/);
  });

  test('minute going backwards is rejected', async () => {
    await expectReject(() => ingest(goalHome(2, 7)), /MinuteWentBackwards/);
  });

  test('next seq is accepted and counted', async () => {
    await ingest(goalHome(2, 10));
    const s = await state();
    assert.equal(s.lastSeq, 2);
    assert.equal(s.home.goals, 1);
  });

  test('event after FullTime is rejected', async () => {
    await asOracle.methods
      .setStatus(statusArg('fullTime'))
      .accountsPartial({ oracle: oracle.publicKey, matchState })
      .rpc();
    const ft = await state();
    assert.equal(statusName(ft.status), 'fullTime');
    assert.equal(ft.minute, 90, 'full time sets minute to 90');
    await expectReject(() => ingest(goalHome(3, 91)), /MatchNotLive/);
  });

  test('FullTime cannot go back to Live', async () => {
    await expectReject(
      () =>
        asOracle.methods
          .setStatus(statusArg('live'))
          .accountsPartial({ oracle: oracle.publicKey, matchState })
          .rpc(),
      /InvalidStatusTransition/,
    );
  });
});
