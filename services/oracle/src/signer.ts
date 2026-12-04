import type { Keypair } from '@solana/web3.js';
import type { MatchEvent } from '@possession/shared';
import { signEvent, type SignedEvent } from '@possession/shared/client';

/** Signs canonical event messages with the oracle key (.keys/oracle.json). */
export class OracleSigner {
  constructor(private readonly keypair: Keypair) {}

  get publicKey() {
    return this.keypair.publicKey;
  }

  sign(matchId: Uint8Array, event: MatchEvent): SignedEvent {
    return signEvent(this.keypair, matchId, {
      seq: event.seq,
      minute: event.minute,
      type: event.type,
      team: event.team,
    });
  }
}
