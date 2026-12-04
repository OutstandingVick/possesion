import type { EventSource, MatchInfo, SourceItem } from './types.js';

/** Placeholder for a real-time feed (Opta / football API). Implements EventSource. */
export class LiveApiSource implements EventSource {
  constructor(readonly info: MatchInfo) {}

  // eslint-disable-next-line require-yield
  async *items(): AsyncIterable<SourceItem> {
    throw new Error('LiveApiSource is not implemented yet');
  }
}
