import type { LiveTrain, TrainsPayload } from '../state/realtime';
import type { Network, TrainState } from './network';

/**
 * Turns ODPT train reports (standing at a station, or between two stations)
 * into chainage positions. Between stations we advance along the track using
 * the timetable run time, so trains move smoothly between 30 s updates.
 */
interface Memo { key: string; start: number; p0: number }
const memo = new Map<string, Memo>();
const smooth = (k: number) => k * k * (3 - 2 * k);

function stopIndices(net: Network, t: LiveTrain): [number, number | null] | null {
  const l = net.line[t.line];
  if (!l) return null;
  const stops = l.net.stops;
  const fi = stops.flatMap((s, i) => (s.station === t.from ? [i] : []));
  if (!fi.length) return null;
  if (!t.to) return [fi[0], null];
  const ti = stops.flatMap((s, i) => (s.station === t.to ? [i] : []));
  if (!ti.length) return [fi[0], null];
  let best: [number, number] = [fi[0], ti[0]];
  for (const a of fi) for (const b of ti) if (Math.abs(a - b) < Math.abs(best[0] - best[1])) best = [a, b];
  return best;
}

export function liveTrainStates(net: Network, payload: TrainsPayload, nowMs: number, out: TrainState[]) {
  const seen = new Set<string>();
  for (const t of payload.trains) {
    // Never show a vehicle past its own validity (ODPT guideline 2.1.2).
    if (t.valid && Date.parse(t.valid) + 2_000 < nowMs) continue;
    const l = net.line[t.line];
    const idx = stopIndices(net, t);
    if (!l || !idx) continue;
    const [fi, ti] = idx;
    const a = l.net.stops[fi].d;
    const info = { live: true, dest: t.dest, type: t.type, delaySec: t.delaySec, number: t.id.split('.').pop() };
    if (ti === null) { out.push({ id: t.id, line: l, d: a, dir: t.dir, info }); continue; }
    const b = l.net.stops[ti].d;
    const key = `${t.from}>${t.to}`;
    seen.add(t.id);
    let m = memo.get(t.id);
    // New segment: assume the report arrived part-way through the run.
    if (!m || m.key !== key) { m = { key, start: payload.receivedAt, p0: 0.15 }; memo.set(t.id, m); }
    const runSec = Math.abs(b - a) / ((l.speedKmh * 1000) / 3600) + 20;
    const p = Math.min(0.92, m.p0 + (nowMs - m.start) / 1000 / runSec);
    out.push({ id: t.id, line: l, d: a + (b - a) * smooth(p), dir: t.dir, info });
  }
  for (const id of memo.keys()) if (!seen.has(id)) memo.delete(id);
}
