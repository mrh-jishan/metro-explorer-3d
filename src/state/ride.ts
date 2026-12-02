import { computed, effect, signal } from '@preact/signals';
import type { RideInfo, RideRequest, RideView } from '../engine/engine';
import type { Journey } from '../sim/planner';
import { liveMode } from './realtime';
import { simSpeed } from './sim';
import { go, route } from './ui';

export const rideRequest = signal<RideRequest | null>(null);
export const rideView = signal<RideView>('chase');
export const rideInfo = signal<RideInfo | null>(null);
/** Station where the ride ends automatically. */
export const exitAt = signal<string | null>(null);
/** True once the followed train has reached the boarding station. */
export const boarded = signal(true);

export interface RideLeg { line: string; dir: 0 | 1; from: string; to: string }
export const rideJourney = signal<{ legs: RideLeg[]; index: number } | null>(null);

export const riding = computed(() => !!rideRequest.value);

let speedBefore: number | null = null;

export function startRide(req: RideRequest, opts: { exitAt?: string } = {}) {
  if (!rideRequest.value && !liveMode.value) {
    // Real-time travel by default; time-lapse is available in the HUD.
    speedBefore = simSpeed.value;
    simSpeed.value = 1;
  }
  rideInfo.value = null;
  boarded.value = !req.boardAt;
  exitAt.value = opts.exitAt ?? null;
  rideRequest.value = { ...req };
}

export function startJourney(j: Journey) {
  const legs = j.legs.map((l) => ({ line: l.line.id, dir: l.dir, from: l.from, to: l.to }));
  if (!legs.length) return;
  rideJourney.value = { legs, index: 0 };
  startRide({ line: legs[0].line, dir: legs[0].dir, boardAt: legs[0].from }, { exitAt: legs[0].to });
}

export function stopRide(goToStation?: string | null) {
  rideRequest.value = null;
  rideJourney.value = null;
  exitAt.value = null;
  rideInfo.value = null;
  if (speedBefore !== null) { simSpeed.value = speedBefore; speedBefore = null; }
  // Show the station page, unless the travel game owns this ride (it continues the mission itself).
  if (goToStation && route.peek().view !== 'play') go('station', goToStation);
}

// Boarding, automatic transfers and arrival.
effect(() => {
  const info = rideInfo.value;
  const req = rideRequest.peek();
  if (!info || info.status !== 'riding' || !req) return;
  if (!boarded.peek()) {
    if (info.atStation && info.atStation === req.boardAt) boarded.value = true;
    return;
  }
  const target = exitAt.peek();
  if (!target || info.atStation !== target) return;
  const j = rideJourney.peek();
  if (j && j.index < j.legs.length - 1) {
    const next = j.legs[j.index + 1];
    rideJourney.value = { ...j, index: j.index + 1 };
    startRide({ line: next.line, dir: next.dir, boardAt: next.from }, { exitAt: next.to });
  } else {
    stopRide(target);
  }
});
