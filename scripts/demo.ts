// pnpm demo: house bot in demo mode (faucet + director) + the web app. Oracle runs start on demand
// from the app ("Try the demo" -> POST /demo/match) at DEMO_SPEED (default 25x, 30s lobby).
import { spawn, type ChildProcess } from 'node:child_process';
import { networkInterfaces } from 'node:os';
import { resolve } from 'node:path';
import { ROOT } from './lib/common.js';

const MATCH = process.env.DEMO_MATCH ?? 'liv-mun-2026-11-22';
const webMode = process.argv.includes('--prod') ? 'start' : 'dev';
// --lan: friends on the same Wi-Fi open http://<this laptop>:3000 on their phones.
const lan = process.argv.includes('--lan');
const lanIp = Object.values(networkInterfaces())
  .flat()
  .find((i) => i && i.family === 'IPv4' && !i.internal)?.address;
if (lan) {
  if (!lanIp) throw new Error('--lan: no network address found (are you on Wi-Fi?)');
  process.env.BIND_HOST = '0.0.0.0';
  // Web app listens on all interfaces too; the app swaps 127.0.0.1 for the page host itself.
  process.env.HOSTNAME = '0.0.0.0';
}
const children: ChildProcess[] = [];

function run(name: string, color: number, cmd: string, args: string[], cwd: string) {
  const child = spawn(cmd, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'], env: process.env });
  children.push(child);
  const tag = `\x1b[${color}m${name.padEnd(9)}\x1b[0m|`;
  for (const stream of [child.stdout!, child.stderr!]) {
    let buf = '';
    stream.on('data', (d: Buffer) => {
      buf += d.toString();
      const lines = buf.split('\n');
      buf = lines.pop() ?? '';
      for (const line of lines) {
        if (line.trim() && !/bigint: Failed/.test(line)) console.log(`${tag} ${line}`);
      }
    });
  }
  child.on('exit', (code) => {
    console.log(`${tag} exited (${code})`);
    shutdown(code ?? 0);
  });
}

let stopping = false;
function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const c of children) if (c.exitCode === null) c.kill('SIGTERM');
  setTimeout(() => process.exit(code), 500);
}
process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

const hb = resolve(ROOT, 'services/house-bot');
run(
  'house-bot',
  36,
  resolve(hb, 'node_modules/.bin/tsx'),
  ['src/index.ts', '--match', MATCH, '--demo'],
  hb,
);
run('web', 32, 'pnpm', ['--filter', '@possession/web', webMode], ROOT);
console.log(`demo: open http://localhost:3000 (phone-sized viewport) — match ${MATCH}`);
if (lan) console.log(`demo: friends on this Wi-Fi open http://${lanIp}:3000 on their phones`);
