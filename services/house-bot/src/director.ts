/**
 * Director mode: spin up a fresh run of the replay on demand so every judge gets a new match.
 * init match + markets -> lookup table -> switch the bot to the run -> oracle with a pre-kickoff window.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { HttpError } from './bot.js';
import { DATA_DIR, ROOT } from './config.js';
import type { OracleMessage } from './feed.js';

export type Phase = 'idle' | 'preparing' | 'lobby' | 'live' | 'fullTime' | 'error';

export interface FeedEvent {
  seq: number;
  minute: number;
  type: string;
  team: string;
  player?: string;
  detail?: string;
  txSig?: string;
}

export interface DirectorState {
  runId: string | null;
  phase: Phase;
  speed: number;
  preKickoffSec: number;
  /** ms epoch; set once the oracle is started. */
  kickoffAt: number | null;
  startedAt: number | null;
  minute: number;
  step: string;
  error: string | null;
  events: FeedEvent[];
}

export interface DirectorOptions {
  matchName: string;
  speed: number;
  preKickoffSec: number;
  /** Switch the bot to this run (after markets + ALT exist). */
  onRun: (runId: string) => Promise<void>;
  log?: (msg: string) => void;
  /** Override for tests. */
  exec?: (args: string[], label: string) => Promise<void>;
  spawnOracle?: (args: string[]) => ChildProcess;
  /** Where the last run id is saved (default data/demo-run.json). */
  statePath?: string;
}

const STATE_PATH = resolve(DATA_DIR, 'demo-run.json');
const TSX = resolve(ROOT, 'node_modules/.bin/tsx');
const ACTIVE: Phase[] = ['preparing', 'lobby', 'live'];

/** Last demo run id (so a restarted bot serves the same match). */
export function lastDemoRun(): string | undefined {
  if (!existsSync(STATE_PATH)) return undefined;
  try {
    return (JSON.parse(readFileSync(STATE_PATH, 'utf8')) as { runId?: string }).runId;
  } catch {
    return undefined;
  }
}

export class Director {
  private oracle?: ChildProcess;
  private s: DirectorState;
  private readonly log: (msg: string) => void;

  constructor(private readonly opts: DirectorOptions) {
    this.log = opts.log ?? console.log;
    this.s = {
      runId: null,
      phase: 'idle',
      speed: opts.speed,
      preKickoffSec: opts.preKickoffSec,
      kickoffAt: null,
      startedAt: null,
      minute: 0,
      step: '',
      error: null,
      events: [],
    };
  }

  state(): DirectorState {
    return { ...this.s, events: [...this.s.events] };
  }

  /** Adopt a run that already exists (bot restarted mid-demo). Phase comes from the book. */
  adopt(runId: string, phase: Phase, minute: number): void {
    this.s = { ...this.s, runId, phase, minute };
  }

  /** Start a fresh run unless one is already being prepared or played (force=true replaces it). */
  start(force = false): DirectorState {
    if (ACTIVE.includes(this.s.phase) && !force) return this.state();
    if (this.s.phase === 'preparing') throw new HttpError(409, 'a match is already being set up');
    const runId = `demo-${Date.now().toString(36)}`;
    this.stopOracle();
    this.s = {
      ...this.s,
      runId,
      phase: 'preparing',
      kickoffAt: null,
      startedAt: Date.now(),
      minute: 0,
      step: 'creating match',
      error: null,
      events: [],
    };
    this.prepare(runId).catch((err) => {
      if (this.s.runId !== runId) return;
      this.s.phase = 'error';
      this.s.error = String(err instanceof Error ? err.message : err).split('\n')[0]!;
      this.log(`director: run ${runId} failed: ${this.s.error}`);
    });
    return this.state();
  }

  private exec(args: string[], label: string): Promise<void> {
    if (this.opts.exec) return this.opts.exec(args, label);
    return new Promise((resolvePromise, reject) => {
      const child = spawn(TSX, args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
      let out = '';
      child.stdout.on('data', (d: Buffer) => (out += d.toString()));
      child.stderr.on('data', (d: Buffer) => (out += d.toString()));
      child.on('exit', (code) => {
        if (code === 0) return resolvePromise();
        reject(
          new Error(`${label} failed (${code}): ${out.trim().split('\n').slice(-3).join(' ')}`),
        );
      });
    });
  }

  private async prepare(runId: string): Promise<void> {
    const m = this.opts.matchName;
    this.log(`director: preparing ${m}#${runId}`);
    await this.exec(['scripts/create-markets.ts', '--match', m, '--run', runId], 'create-markets');
    this.s.step = 'creating lookup table';
    await this.exec(['scripts/create-alt.ts', '--match', m, '--run', runId], 'create-alt');
    if (this.s.runId !== runId) return;
    this.s.step = 'syncing house bot';
    await this.opts.onRun(runId);
    const statePath = this.opts.statePath ?? STATE_PATH;
    mkdirSync(dirname(statePath), { recursive: true });
    writeFileSync(statePath, `${JSON.stringify({ runId, createdAt: new Date().toISOString() })}\n`);

    const args = [
      'services/oracle/src/index.ts',
      '--match',
      m,
      '--run',
      runId,
      '--speed',
      String(this.opts.speed),
      '--no-init',
      '--start-delay',
      String(this.opts.preKickoffSec),
    ];
    this.oracle = this.opts.spawnOracle
      ? this.opts.spawnOracle(args)
      : spawn(TSX, args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    const child = this.oracle;
    child.stdout?.on('data', (d: Buffer) => {
      for (const line of d.toString().split('\n')) if (line.trim()) this.log(`  oracle | ${line}`);
    });
    child.stderr?.on('data', (d: Buffer) => {
      const text = d.toString().trim();
      if (text && !/bigint: Failed/.test(text)) this.log(`  oracle ! ${text}`);
    });
    child.on('exit', (code) => {
      if (this.oracle === child) this.oracle = undefined;
      if (this.s.runId === runId && code && this.s.phase !== 'fullTime') {
        this.s.phase = 'error';
        this.s.error = `oracle exited (${code})`;
      }
    });
    this.s.kickoffAt = Date.now() + this.opts.preKickoffSec * 1000;
    this.s.phase = 'lobby';
    this.s.step = 'waiting for kickoff';
    this.log(`director: ${m}#${runId} kicks off in ${this.opts.preKickoffSec}s`);
  }

  /** Oracle feed for the current run. */
  onOracle(msg: OracleMessage): void {
    if (!this.s.runId) return;
    if (msg.type === 'tick' && typeof msg.minute === 'number') {
      this.s.minute = Math.max(this.s.minute, msg.minute);
    }
    if (msg.type === 'status') {
      if (msg.status === 'live' && this.s.phase !== 'fullTime') {
        this.s.phase = 'live';
        this.s.kickoffAt =
          this.s.kickoffAt && this.s.kickoffAt < Date.now() ? this.s.kickoffAt : Date.now();
      }
      if (msg.status === 'fullTime') {
        this.s.phase = 'fullTime';
        this.s.minute = 90;
      }
    }
    if (msg.type === 'event' && msg.event && !this.s.events.some((e) => e.seq === msg.event!.seq)) {
      this.s.events.push({ ...msg.event, txSig: msg.txSig });
      this.s.minute = Math.max(this.s.minute, msg.event.minute);
    }
  }

  private stopOracle(): void {
    if (this.oracle && this.oracle.exitCode === null) this.oracle.kill('SIGTERM');
    this.oracle = undefined;
  }

  close(): void {
    this.stopOracle();
  }
}
