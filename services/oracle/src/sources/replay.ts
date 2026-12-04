import { loadReplay, type Replay } from '@possession/shared/replay';
import { FULL_TIME_MINUTE, delayForMinute, itemMinute } from './timeline.js';
import type { EventSource, MatchInfo, SourceItem } from './types.js';

export interface ReplayOptions {
  /** Playback speed multiplier: 10 plays a 90-minute match in 9 minutes. */
  speed: number;
  /** Start the clock here; earlier items are emitted immediately (catch-up). */
  fromMinute: number;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error('aborted'));
    if (ms <= 0) return resolve();
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('aborted'));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/** Plays a replay file on a timeline: kickoff at 0', events at their minute, full time at 90'. */
export class ReplaySource implements EventSource {
  readonly info: MatchInfo;
  private readonly timeline: SourceItem[];

  constructor(
    replay: Replay,
    private readonly opts: ReplayOptions,
  ) {
    this.info = { matchId: replay.matchId, home: replay.home, away: replay.away };
    const lastMinute = replay.events.at(-1)?.minute ?? 0;
    this.timeline = [
      { kind: 'status', status: 'live', minute: 0 },
      ...replay.events.map((event): SourceItem => ({ kind: 'event', event })),
      { kind: 'status', status: 'fullTime', minute: Math.max(FULL_TIME_MINUTE, lastMinute) },
    ];
  }

  static fromFile(path: string, opts: ReplayOptions): ReplaySource {
    return new ReplaySource(loadReplay(path), opts);
  }

  /** The full ordered timeline, without waiting. */
  get schedule(): readonly SourceItem[] {
    return this.timeline;
  }

  async *items(signal?: AbortSignal): AsyncIterable<SourceItem> {
    const start = Date.now();
    for (const item of this.timeline) {
      const due = delayForMinute(itemMinute(item), this.opts.fromMinute, this.opts.speed);
      await sleep(due - (Date.now() - start), signal);
      yield item;
    }
  }
}
