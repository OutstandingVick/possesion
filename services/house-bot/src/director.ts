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
  /** Replay starts at this minute (Jump to 60'). */
  fromMinute: number;
  /** ms epoch when the next run auto-starts (set at full time while visitors are around). */
  nextRunAt: number | null;
  /** Squads can be built until this minute. */
  joinCutoff: number;
  /** Distinct visitors polling in the last minute. */
  watching: number;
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
  /** Seconds after full time before the next run starts (default 20). */
  queueSec?: number;
  /** Auto-queue only if someone polled within this window (default 120s). */
  demandWindowMs?: number;
  joinCutoff?: number;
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
  /** Next run's markets + ALT, prepared while the current match plays. */
  private warm?: { runId: string; ready: Promise<void> };
  private queueTimer?: NodeJS.Timeout;
  private lastSeen = 0;
  private readonly viewers = new Map<string, number>();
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
      fromMinute: 0,
      nextRunAt: null,
      joinCutoff: opts.joinCutoff ?? 15,
      watching: 0,
    };
  }

  /** A visitor is looking (drives auto-queue). */
  touch(viewer?: string): void {
    const now = Date.now();
    this.lastSeen = now;
    if (viewer) this.viewers.set(viewer.slice(0, 64), now);
    if (this.viewers.size > 5000) this.viewers.clear();
  }

  private watching(): number {
    const since = Date.now() - 60_000;
    let n = 0;
    for (const [id, at] of this.viewers) {
      if (at >= since) n++;
      else this.viewers.delete(id);
    }
    return n;
  }

  /** Squads are still open for this run. */
  canJoin(): boolean {
    if (this.s.phase === 'preparing' || this.s.phase === 'lobby') return true;
    return this.s.phase === 'live' && this.s.minute < this.s.joinCutoff;
  }

  state(): DirectorState {
    return { ...this.s, events: [...this.s.events], watching: this.watching() };
  }

  /** Adopt a run that already exists (bot restarted mid-demo). Phase comes from the book. */
  adopt(runId: string, phase: Phase, minute: number): void {
    // The oracle was our child process, so a run that was mid-match died with the old bot:
    // mark it interrupted so the next visitor gets a fresh match instead of a frozen clock.
    if (phase === 'live' || phase === 'lobby' || phase === 'preparing') {
      // Show it as idle (not a scary "setup failed") so the next visitor just starts a fresh one.
      this.s = { ...this.s, runId: null, phase: 'idle', minute: 0, error: null };
      return;
    }
    this.s = { ...this.s, runId, phase, minute };
  }

  /** Start a fresh run unless one is already being prepared or played (force=true replaces it). */
  start(force = false, fromMinute = 0): DirectorState {
    if (ACTIVE.includes(this.s.phase) && !force) return this.state();
    if (this.s.phase === 'preparing') throw new HttpError(409, 'a match is already being set up');
    this.clearQueue();
    const warm = this.warm;
    this.warm = undefined;
    const runId = warm?.runId ?? `demo-${Date.now().toString(36)}`;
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
      fromMinute: Math.max(0, Math.min(89, Math.floor(fromMinute))),
      nextRunAt: null,
    };
    this.prepare(runId, warm?.ready).catch((err) => {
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

  /** Markets + lookup table for a run (the slow, on-chain part). */
  private async setup(runId: string, onStep?: (s: string) => void): Promise<void> {
    const m = this.opts.matchName;
    await this.exec(['scripts/create-markets.ts', '--match', m, '--run', runId], 'create-markets');
    onStep?.('creating lookup table');
    await this.exec(['scripts/create-alt.ts', '--match', m, '--run', runId], 'create-alt');
  }

  /** Prepare the next run in the background so it starts in seconds. */
  prewarm(): void {
    if (this.warm) return;
    const runId = `demo-${Date.now().toString(36)}`;
    const ready = this.setup(runId);
    this.warm = { runId, ready };
    ready.then(
      () => this.log(`director: next run ${runId} pre-warmed`),
      (err) => {
        if (this.warm?.runId === runId) this.warm = undefined;
        this.log(`director: pre-warm failed: ${String(err).split('\n')[0]}`);
      },
    );
  }

  private async prepare(runId: string, ready?: Promise<void>): Promise<void> {
    const m = this.opts.matchName;
    this.log(`director: preparing ${m}#${runId}${ready ? ' (pre-warmed)' : ''}`);
    if (ready) {
      this.s.step = 'finishing setup';
      // A failed pre-warm falls back to a cold setup of the same run id.
      await ready.catch(() => this.setup(runId, (st) => (this.s.step = st)));
    } else {
      await this.setup(runId, (st) => (this.s.step = st));
    }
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
      ...(this.s.fromMinute > 0 ? ['--from-minute', String(this.s.fromMinute)] : []),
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
        this.prewarm();
      }
      if (msg.status === 'fullTime' && this.s.phase !== 'fullTime') {
        this.s.phase = 'fullTime';
        this.s.minute = 90;
        this.queueNext();
      }
    }
    if (msg.type === 'event' && msg.event && !this.s.events.some((e) => e.seq === msg.event!.seq)) {
      this.s.events.push({ ...msg.event, txSig: msg.txSig });
      this.s.minute = Math.max(this.s.minute, msg.event.minute);
    }
  }

  /** At full time: start the next run after queueSec if anyone has been here recently. */
  private queueNext(): void {
    const window = this.opts.demandWindowMs ?? 120_000;
    if (Date.now() - this.lastSeen > window) return;
    const delay = (this.opts.queueSec ?? 20) * 1000;
    this.prewarm();
    this.s.nextRunAt = Date.now() + delay;
    this.clearQueue();
    this.queueTimer = setTimeout(() => {
      this.queueTimer = undefined;
      if (this.s.phase === 'fullTime' || this.s.phase === 'error') this.start();
    }, delay);
    this.queueTimer.unref?.();
  }

  private clearQueue(): void {
    if (this.queueTimer) clearTimeout(this.queueTimer);
    this.queueTimer = undefined;
  }

  private stopOracle(): void {
    if (this.oracle && this.oracle.exitCode === null) this.oracle.kill('SIGTERM');
    this.oracle = undefined;
  }

  close(): void {
    this.clearQueue();
    this.stopOracle();
  }
}
