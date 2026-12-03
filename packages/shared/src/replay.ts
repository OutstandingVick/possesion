import { readFileSync } from 'node:fs';
import { z } from 'zod';
import type { MatchEvent } from './types.js';

export const replayEventSchema = z.object({
  seq: z.number().int().positive(),
  minute: z.number().int().min(0).max(90),
  type: z.enum(['card', 'corner', 'goal', 'shot_on_target']),
  team: z.enum(['home', 'away']),
  detail: z.string().optional(),
  player: z.string().optional(),
});

export const replaySchema = z
  .object({
    matchId: z.string().min(1),
    home: z.string().min(1),
    away: z.string().min(1),
    venue: z.string().optional(),
    events: z.array(replayEventSchema),
  })
  .superRefine((replay, ctx) => {
    replay.events.forEach((ev, i) => {
      if (ev.seq !== i + 1) {
        ctx.addIssue({
          code: 'custom',
          path: ['events', i, 'seq'],
          message: `seq must increase by 1 from 1 (expected ${i + 1}, got ${ev.seq})`,
        });
      }
      const prev = replay.events[i - 1];
      if (prev && ev.minute < prev.minute) {
        ctx.addIssue({
          code: 'custom',
          path: ['events', i, 'minute'],
          message: `minute must be non-decreasing (${prev.minute} -> ${ev.minute})`,
        });
      }
    });
  });

export type ReplayFile = z.infer<typeof replaySchema>;

export interface Replay extends Omit<ReplayFile, 'events'> {
  events: MatchEvent[];
}

/** Read, validate and normalise a replay JSON file. Throws on invalid data. */
export function loadReplay(path: string): Replay {
  const parsed = replaySchema.parse(JSON.parse(readFileSync(path, 'utf8')));
  return {
    ...parsed,
    events: parsed.events.map((ev) => ({ ...ev, matchId: parsed.matchId })),
  };
}

/** Final score from goal events. */
export function scoreFromEvents(events: MatchEvent[]): { home: number; away: number } {
  return events.reduce((s, ev) => (ev.type === 'goal' ? { ...s, [ev.team]: s[ev.team] + 1 } : s), {
    home: 0,
    away: 0,
  });
}
