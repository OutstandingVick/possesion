/** The one state the pitch is in. Each maps to exactly one message and one call to action. */
import type { Phase } from './api';

export type PitchState = 'offline' | 'idle' | 'lobby' | 'live-open' | 'live-locked' | 'full-time';

export function pitchState(i: {
  offline: boolean;
  phase: Phase | undefined;
  minute: number;
  cutoff: number;
}): PitchState {
  if (i.offline) return 'offline';
  switch (i.phase) {
    case 'preparing':
    case 'lobby':
      return 'lobby';
    case 'live':
      return i.minute < i.cutoff ? 'live-open' : 'live-locked';
    case 'fullTime':
      return 'full-time';
    default:
      return 'idle'; // idle, error, or not loaded yet
  }
}

/** Slips can be built only while the lobby is open or the live match is before the cutoff. */
export const canBuild = (s: PitchState) => s === 'lobby' || s === 'live-open';
