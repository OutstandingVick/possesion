/** Match clock: emits the current match minute once per minute (wall time scaled by speed). No chain writes. */
export interface TickerOptions {
  speed: number;
  fromMinute: number;
  /** Last minute to emit (full time). */
  until: number;
  onTick: (minute: number) => void;
  now?: () => number;
}

const MS_PER_MINUTE = 60_000;

export function minuteAt(elapsedMs: number, fromMinute: number, speed: number): number {
  return fromMinute + Math.floor((elapsedMs * speed) / MS_PER_MINUTE);
}

export class Ticker {
  private timer?: ReturnType<typeof setTimeout>;
  private last = -1;
  private start = 0;

  constructor(private readonly opts: TickerOptions) {}

  private now(): number {
    return (this.opts.now ?? Date.now)();
  }

  private reset(): void {
    this.start = this.now();
    this.step();
  }

  /** Start the clock at kickoff. */
  begin(): void {
    this.reset();
  }

  private step(): void {
    const { speed, fromMinute, until, onTick } = this.opts;
    const minute = Math.min(until, minuteAt(this.now() - this.start, fromMinute, speed));
    if (minute > this.last) {
      this.last = minute;
      onTick(minute);
    }
    if (minute >= until) return;
    const nextAt = this.start + ((minute + 1 - fromMinute) * MS_PER_MINUTE) / speed;
    this.timer = setTimeout(() => this.step(), Math.max(0, nextAt - this.now()));
  }

  get minute(): number {
    return this.last;
  }

  stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
  }
}
