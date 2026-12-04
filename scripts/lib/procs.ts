// Child-process + WebSocket helpers shared by the devnet E2E scripts.
import { spawn, type ChildProcess } from 'node:child_process';
import { resolve as resolvePath } from 'node:path';
import WebSocket from 'ws';
import { ROOT } from './common.js';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Children are always stopped, even if the run fails. */
const children: ChildProcess[] = [];
export function stopChildren(): void {
  for (const c of children) if (c.exitCode === null) c.kill('SIGTERM');
}
process.on('exit', stopChildren);
process.on('SIGINT', () => process.exit(130));

/** Connect to a WebSocket, retrying until it accepts. */
export async function connectWs(url: string, attempts = 30): Promise<WebSocket> {
  for (let i = 0; i < attempts; i++) {
    const ws = new WebSocket(url);
    const ok = await new Promise<boolean>((r) => {
      ws.once('open', () => r(true));
      ws.once('error', () => r(false));
    });
    if (ok) return ws;
    await sleep(500);
  }
  throw new Error(`could not connect to ${url}`);
}

/** Spawn a workspace service and resolve once it prints its ready line. */
export function startService(
  service: 'house-bot' | 'oracle',
  args: string[],
  ready: RegExp,
  quiet: RegExp = /^$/,
): Promise<ChildProcess> {
  const cwd = resolvePath(ROOT, 'services', service);
  return new Promise((resolve, reject) => {
    // Run tsx directly (not via pnpm) so SIGTERM reaches the service itself.
    const child = spawn(resolvePath(cwd, 'node_modules/.bin/tsx'), ['src/index.ts', ...args], {
      cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    children.push(child);
    let isReady = false;
    const onLine = (line: string) => {
      if (!line.trim() || /bigint: Failed/.test(line) || quiet.test(line)) return;
      console.log(`    ${service} | ${line}`);
      if (!isReady && ready.test(line)) {
        isReady = true;
        resolve(child);
      }
    };
    for (const stream of [child.stdout!, child.stderr!]) {
      let buf = '';
      stream.on('data', (d: Buffer) => {
        buf += d.toString();
        const lines = buf.split('\n');
        buf = lines.pop() ?? '';
        lines.forEach(onLine);
      });
    }
    child.on('exit', (code) => {
      if (!isReady) reject(new Error(`${service} exited early (${code})`));
    });
  });
}

export function printTable(rows: string[][]): void {
  const widths = rows[0]!.map((_, i) => Math.max(...rows.map((r) => r[i]!.length)));
  rows.forEach((r, i) => {
    console.log('  ' + r.map((cell, j) => cell.padEnd(widths[j]!)).join('  '));
    if (i === 0) console.log('  ' + widths.map((w) => '-'.repeat(w)).join('  '));
  });
}
