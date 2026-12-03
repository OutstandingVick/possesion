import type { MatchEvent } from '@possession/shared';

// TODO(phase 1): load replay from data/replays, sign events, push via ingest_event.
const queue: MatchEvent[] = [];

console.log(`oracle ready (queued events: ${queue.length})`);
