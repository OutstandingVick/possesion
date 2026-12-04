import type { SourceItem } from './types.js';

export const FULL_TIME_MINUTE = 90;
const MS_PER_MINUTE = 60_000;

/** Wall-clock delay (ms from start) at which an item at `minute` fires. Items before `fromMinute` fire at 0. */
export function delayForMinute(minute: number, fromMinute: number, speed: number): number {
  if (speed <= 0) throw new Error('speed must be > 0');
  return (Math.max(0, minute - fromMinute) * MS_PER_MINUTE) / speed;
}

export function itemMinute(item: SourceItem): number {
  return item.kind === 'status' ? item.minute : item.event.minute;
}
