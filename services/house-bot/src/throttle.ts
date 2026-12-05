/** Sliding-window request limiter per key (IP). Generous: a whole room may share one IP. Keeps one script from hogging the shared bot. */
export class Throttle {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly limit = Number(process.env.API_POSTS_PER_MIN ?? 300),
    private readonly windowMs = 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  /** true = allowed (and counted). */
  take(key: string): boolean {
    const t = this.now();
    const since = t - this.windowMs;
    const list = (this.hits.get(key) ?? []).filter((x) => x > since);
    if (list.length >= this.limit) {
      this.hits.set(key, list);
      return false;
    }
    list.push(t);
    this.hits.set(key, list);
    if (this.hits.size > 10_000) this.hits.clear();
    return true;
  }
}
