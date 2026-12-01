import type { TrainState } from './network';

/**
 * Train control ("dispatcher"): fixed-block style separation on each line and
 * direction. Trains are ordered by chainage in their direction of travel; a
 * follower that would come closer than one train length + a safety margin to
 * the train ahead is held back. Runs every frame on simulated trains (live
 * trains come from real positions and are only rendered).
 */
const MARGIN_M = 80;
const CAR_M = 20;

export function dispatch(trains: TrainState[]) {
  const groups = new Map<string, TrainState[]>();
  for (const t of trains) {
    if (t.info?.live || t.line.mode === 'bus') continue;
    const k = `${t.line.id}:${t.dir}`;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(t);
  }
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const l = list[0].line;
    const L = l.net.length;
    const need = (l.cars ?? 8) * CAR_M + MARGIN_M;
    const fwd = list[0].dir === 0 ? 1 : -1;
    // Position along the direction of travel (loops: unwrap relative to the first train).
    const pos = (t: TrainState) => fwd * t.d;
    list.sort((a, b) => pos(b) - pos(a)); // leader first
    for (let i = 1; i < list.length; i++) {
      const lead = list[i - 1], fol = list[i];
      let gap = pos(lead) - pos(fol);
      if (l.loop && gap < 0) gap += L;
      if (gap < need) fol.d = l.loop ? (((lead.d - fwd * need) % L) + L) % L : lead.d - fwd * need;
    }
    if (l.loop) {
      // Last train vs the first one, across the loop seam.
      const lead = list[0], fol = list[list.length - 1];
      let gap = pos(lead) + (fwd > 0 ? L : -L) * fwd - pos(fol);
      gap = ((gap % L) + L) % L;
      if (gap < need && list.length > 2) fol.d = (((lead.d - fwd * need) % L) + L) % L;
    }
  }
}
