import { sha256 } from '@noble/hashes/sha2.js';
import type { EventType, Team } from './types.js';

/** u8 codes used on-chain. Keep in sync with programs/possession/src/state/event.rs. */
export const EVENT_TYPE_CODE: Record<EventType, number> = {
  card: 0,
  corner: 1,
  goal: 2,
  shot_on_target: 3,
};
export const TEAM_CODE: Record<Team, number> = { home: 0, away: 1 };

export const EVENT_MESSAGE_LEN = 39;

/** On-chain match id: sha256 of the UTF-8 match id string. */
export function matchIdHash(matchId: string): Uint8Array {
  return sha256(new TextEncoder().encode(matchId));
}

export interface EventMessageFields {
  matchId: Uint8Array;
  seq: number;
  minute: number;
  type: EventType;
  team: Team;
}

/**
 * Canonical bytes the oracle signs: Borsh of {match_id: [u8;32], seq: u32, minute: u8, type: u8, team: u8}.
 * Byte-for-byte identical to `EventMessage::to_bytes` in the program.
 */
export function encodeEventMessage(ev: EventMessageFields): Uint8Array {
  if (ev.matchId.length !== 32) throw new Error('matchId must be 32 bytes');
  if (!Number.isInteger(ev.seq) || ev.seq < 0 || ev.seq > 0xffffffff)
    throw new Error('seq out of u32 range');
  if (!Number.isInteger(ev.minute) || ev.minute < 0 || ev.minute > 0xff)
    throw new Error('minute out of u8 range');
  const out = new Uint8Array(EVENT_MESSAGE_LEN);
  out.set(ev.matchId, 0);
  new DataView(out.buffer).setUint32(32, ev.seq, true);
  out[36] = ev.minute;
  out[37] = EVENT_TYPE_CODE[ev.type];
  out[38] = TEAM_CODE[ev.team];
  return out;
}
