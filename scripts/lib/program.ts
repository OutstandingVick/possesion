import { Keypair } from '@solana/web3.js';
import { getProgram as getSharedProgram } from '@possession/shared/client';
import { connection } from './common.js';

export { housePdas, matchStatePda, onchainMatchId, statusName } from '@possession/shared/client';

export function getProgram(payer: Keypair) {
  return getSharedProgram(connection(), payer);
}
