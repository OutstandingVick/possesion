import { utils } from '@coral-xyz/anchor';
import type { Keypair } from '@solana/web3.js';
import type { Broadcaster } from './broadcast.js';
import type { OracleSigner } from './signer.js';
import type { ChainSubmitter, OnchainMatch } from './submitter.js';
import type { EventSource } from './sources/types.js';

export interface RunOptions {
  source: EventSource;
  signer: OracleSigner;
  chain: ChainSubmitter;
  broadcaster?: Broadcaster;
  house?: Keypair;
  initMatch: boolean;
  signal?: AbortSignal;
  log?: (msg: string) => void;
}

const fmtCounts = (s: OnchainMatch) =>
  `goals ${s.home.goals}-${s.away.goals}, cards ${s.home.cards}-${s.away.cards}`;

/** Drive a source to completion: ensure the match exists, then sign and submit every item in order. */
export async function runOracle(opts: RunOptions): Promise<OnchainMatch> {
  const { source, signer, chain, broadcaster, signal } = opts;
  const log = opts.log ?? console.log;

  let state = await chain.fetch();
  if (!state) {
    if (!opts.initMatch || !opts.house) {
      throw new Error(
        'MatchState not found. Run with the house key in .keys/ (or without --no-init).',
      );
    }
    log(
      `init_match ${source.info.matchId} (house ${opts.house.publicKey.toBase58()}): ${await chain.initMatch(opts.house)}`,
    );
    state = await chain.fetch();
  }
  if (!state) throw new Error('MatchState still missing after init_match');
  if (state.status === 'fullTime') {
    log(
      `match already at full time (last_seq ${state.lastSeq}); use --run <id> to replay it again`,
    );
    return state;
  }
  if (state.lastSeq > 0) log(`resuming after seq ${state.lastSeq} (status ${state.status})`);

  for await (const item of source.items(signal)) {
    if (item.kind === 'status') {
      if (item.status === 'live' && state.status !== 'scheduled') continue;
      const txSig = await chain.setStatus(item.status);
      state = (await chain.fetch()) ?? state;
      log(`${String(item.minute).padStart(3)}'  status -> ${item.status}  ${txSig}`);
      broadcaster?.send({ type: 'status', status: item.status, minute: item.minute, txSig });
      continue;
    }

    const { event } = item;
    if (event.seq <= state.lastSeq) continue;
    const signed = signer.sign(chain.matchId, event);
    const txSig = await chain.submitEvent(event, signed);
    state = (await chain.fetch()) ?? state;
    const counts = { home: state.home, away: state.away };
    log(
      `${String(event.minute).padStart(3)}'  #${event.seq} ${event.type} ${event.team}${event.player ? ` (${event.player})` : ''}  ${fmtCounts(state)}  ${txSig}`,
    );
    broadcaster?.send({
      type: 'event',
      event,
      signature: utils.bytes.bs58.encode(signed.signature),
      txSig,
      counts,
    });
  }
  return state;
}
