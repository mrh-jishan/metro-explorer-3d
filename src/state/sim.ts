import { computed, effect, signal } from '@preact/signals';
import type { Period } from '../core/types';
import { periodAt } from '../sim/network';
import { liveMode } from './realtime';
import { cityPack } from './city';

/**
 * Simulation clock. The engine advances `simTime` every frame without
 * notifying subscribers; `simMinute` changes once per simulated minute and is
 * what the UI subscribes to, so the clock never re-renders at 60 fps.
 */
/** Seconds since local midnight in a time zone. */
export function zonedSeconds(tz: string, d = new Date()): number {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
  return +p.hour * 3600 + +p.minute * 60 + +p.second + d.getMilliseconds() / 1000;
}

export const simTimezone = signal('Asia/Tokyo');
let time = zonedSeconds(simTimezone.peek());

export const simMinute = signal(Math.floor(time / 60));
export const simSpeed = signal(30); // simulated seconds per real second
export const simPaused = signal(false);
export const period = computed<Period>(() => periodAt(simMinute.value * 60));

export const SPEEDS = [1, 30, 120, 600] as const;

export function simTime(): number {
  return time;
}

// Use the city's own clock when the city changes.
effect(() => {
  const tz = cityPack.value?.meta.timezone;
  if (tz && tz !== simTimezone.peek()) { simTimezone.value = tz; time = zonedSeconds(tz); }
});

export function advanceSim(realDtSec: number) {
  if (liveMode.value) {
    // Live: locked to the real clock in the city's time zone.
    time = zonedSeconds(simTimezone.peek());
  } else {
    if (simPaused.value) return;
    time = (time + realDtSec * simSpeed.value) % 86400;
  }
  const m = Math.floor(time / 60);
  if (m !== simMinute.value) simMinute.value = m;
}

/** Leave live mode (any manual time control means we're simulating). */
export function goSimulated() {
  if (liveMode.value) liveMode.value = false;
}

export function goLive() {
  liveMode.value = true;
  simPaused.value = false;
  time = zonedSeconds(simTimezone.peek());
  simMinute.value = Math.floor(time / 60);
}

export function setSimTime(sec: number) {
  goSimulated();
  time = ((sec % 86400) + 86400) % 86400;
  simMinute.value = Math.floor(time / 60);
}
