import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { loadReplay } from '@possession/shared/replay';
import { ROOT, loadKeypair } from './lib/common.js';
import { getProgram, matchStatePda, onchainMatchId, statusName } from './lib/program.js';

const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== '--'),
  options: { match: { type: 'string' }, run: { type: 'string' } },
});
if (!values.match) {
  console.log('Usage: pnpm check:match --match <replay name | match id> [--run <id>]');
  process.exit(1);
}

// Accept a replay name (data/replays/<name>.json) or a raw match id.
const replayPath = resolve(ROOT, 'data/replays', `${values.match}.json`);
const replay = existsSync(replayPath) ? loadReplay(replayPath) : undefined;
const matchIdStr = replay?.matchId ?? values.match;

async function main() {
  const program = getProgram(loadKeypair('oracle'));
  const pda = matchStatePda(program.programId, onchainMatchId(matchIdStr, values.run));
  const s = await program.account.matchState.fetchNullable(pda);

  console.log(`Match ${matchIdStr}${values.run ? `#${values.run}` : ''}`);
  console.log(`  MatchState  ${pda.toBase58()}`);
  if (!s) {
    console.log('  not initialised (run the oracle first)');
    process.exitCode = 1;
    return;
  }
  const home = replay?.home ?? 'home';
  const away = replay?.away ?? 'away';
  console.log(`  status      ${statusName(s.status)}`);
  console.log(`  minute      ${s.minute}`);
  console.log(`  last_seq    ${s.lastSeq}`);
  console.log(`  oracle      ${s.oracle.toBase58()}`);
  console.log(`  ${''.padEnd(16)} ${home.padStart(18)} ${away.padStart(18)}`);
  for (const [label, key] of [
    ['goals', 'goals'],
    ['cards', 'cards'],
    ['corners', 'corners'],
    ['shots on target', 'shotsOnTarget'],
  ] as const) {
    console.log(
      `  ${label.padEnd(16)} ${String(s.home[key]).padStart(18)} ${String(s.away[key]).padStart(18)}`,
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
