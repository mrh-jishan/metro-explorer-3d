import type { CityPack, LineMeta, NetworkLine, Operator, Period, Station } from '../core/types';

/**
 * Runtime view of a city's network. Joins generated geometry (NetworkLine)
 * with hand-written metadata (LineMeta) and precomputes one timetable profile
 * per direction, so trains, departure boards and the planner all agree.
 */
export interface Profile {
  /** Stop indices (into net.stops) in the order this direction visits them. */
  order: number[];
  /** Chainage of each visited stop. */
  ds: number[];
  /** Signed distance to the next visited stop (loops wrap round). */
  delta: number[];
  /** Arrival time at each visited stop, seconds after leaving the first. */
  arr: number[];
  /** Time for one trip (loops: one full lap). */
  trip: number;
}

export interface Line extends LineMeta {
  net: NetworkLine;
  op: Operator;
  dwell: number;
  prof: [Profile, Profile];
  /** Direction labels: [direction 0, direction 1]. */
  heads: [string, string];
}

export interface Network {
  lines: Line[];
  line: Record<string, Line>;
  stations: Station[];
  station: Record<string, Station>;
  /** station id → [line id, stop index][] */
  stopsAt: Record<string, [string, number][]>;
  through?: NonNullable<CityPack['throughServices']>;
  /** Walking links between nearby stops, seconds. */
  walks?: { a: string; b: string; sec: number }[];
}

const ACCEL_PENALTY = 20; // seconds lost per stop to braking + acceleration

function makeProfile(net: NetworkLine, order: number[], loop: boolean, dir: 0 | 1, v: number, dwell: number): Profile {
  const L = net.length;
  const ds = order.map((i) => net.stops[i].d);
  const delta: number[] = [];
  const n = ds.length;
  for (let i = 0; i < n; i++) {
    const next = i + 1 < n ? ds[i + 1] : loop ? ds[0] : ds[i];
    let d = next - ds[i];
    if (loop) d = dir === 0 ? ((d % L) + L) % L : -((((ds[i] - next) % L) + L) % L);
    delta.push(d);
  }
  const arr = [0];
  for (let i = 1; i < n; i++) arr.push(arr[i - 1] + dwell + Math.abs(delta[i - 1]) / v + ACCEL_PENALTY);
  let trip = arr[n - 1] + dwell;
  if (loop) trip += Math.abs(delta[n - 1]) / v + ACCEL_PENALTY;
  return { order, ds, delta, arr, trip };
}

export function buildNetwork(pack: CityPack): Network {
  allNight = !!pack.meta.allNight;
  const station = Object.fromEntries(pack.network.stations.map((s) => [s.id, s]));
  const opById = Object.fromEntries(pack.operators.map((o) => [o.id, o]));
  const lines: Line[] = [];
  for (const meta of pack.lines) {
    const net = pack.network.lines.find((l) => l.id === meta.id);
    if (!net || net.stops.length < 2) continue;
    const v = (meta.speedKmh * 1000) / 3600;
    const dwell = meta.dwellSec ?? (meta.mode === 'metro' ? 20 : 30);
    const idx = net.stops.map((_, i) => i);
    const loop = !!meta.loop;
    const fwd = makeProfile(net, idx, loop, 0, v, dwell);
    const rev = makeProfile(net, loop ? [0, ...idx.slice(1).reverse()] : [...idx].reverse(), loop, 1, v, dwell);
    const nm = (i: number) => station[net.stops[i].station]?.name ?? '';
    lines.push({
      ...meta, net, op: opById[meta.operator], dwell, prof: [fwd, rev],
      heads: loop ? ['Outer loop', 'Inner loop'] : [nm(idx.length - 1), nm(0)],
    });
  }
  const stopsAt: Record<string, [string, number][]> = {};
  for (const l of lines) l.net.stops.forEach((s, i) => (stopsAt[s.station] ??= []).push([l.id, i]));
  return { lines, line: Object.fromEntries(lines.map((l) => [l.id, l])), stations: pack.network.stations, station, stopsAt, walks: walkingLinks(pack.network.stations, lines), through: pack.throughServices ?? [] };
}

/**
 * Walking links between stops of different networks: bus stop ↔ station
 * (≤ 300 m) and bus stop ↔ bus stop (≤ 150 m). Grid-hashed, so it stays fast.
 */
function walkingLinks(stations: Station[], lines: Line[]): { a: string; b: string; sec: number }[] {
  const bus = new Set<string>();
  for (const l of lines) if (l.mode === 'bus') for (const s of l.net.stops) bus.add(s.station);
  if (!bus.size) return [];
  const CELL = 300;
  const grid = new Map<string, Station[]>();
  const key = (x: number, z: number) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
  for (const s of stations) { const k = key(s.pos[0], s.pos[1]); (grid.get(k) ?? grid.set(k, []).get(k)!).push(s); }
  const out: { a: string; b: string; sec: number }[] = [];
  for (const s of stations) {
    if (!bus.has(s.id)) continue;
    const gx = Math.floor(s.pos[0] / CELL), gz = Math.floor(s.pos[1] / CELL);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      for (const o of grid.get(`${gx + dx},${gz + dz}`) ?? []) {
        if (o.id === s.id) continue;
        const oBus = bus.has(o.id);
        if (oBus && o.id < s.id) continue; // each bus-bus pair once
        const d = Math.hypot(o.pos[0] - s.pos[0], o.pos[1] - s.pos[1]);
        if (d > (oBus ? 150 : 300)) continue;
        out.push({ a: s.id, b: o.id, sec: Math.round((d * 1.3) / 1.2) + 60 });
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- time

export function periodAt(secOfDay: number): Period {
  const h = (secOfDay / 3600) % 24;
  if (h < 5) return 'night';
  if ((h >= 7 && h < 9.5) || (h >= 17.5 && h < 19.5)) return 'peak';
  if (h >= 21) return 'evening';
  return 'day';
}

export const PERIOD_LABEL: Record<Period, string> = { peak: 'Rush hour', day: 'Daytime', evening: 'Evening', night: 'Late night' };

/** Set from the city pack: some systems (New York) run all night. */
let allNight = false;

/** Most urban trains stop between about 00:45 and 05:00 (unless the city runs all night). */
export function inService(secOfDay: number): boolean {
  if (allNight) return true;
  const h = (secOfDay / 3600) % 24;
  return !(h >= 0.75 && h < 5);
}

export function formatClock(secOfDay: number): string {
  const s = ((Math.floor(secOfDay) % 86400) + 86400) % 86400;
  return `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`;
}

function hash(s: string): number {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return (h % 997) / 997;
}

/** Seconds since the most recent train left the start of this direction's profile. */
function phase(l: Line, dir: 0 | 1, t: number, h: number): number {
  return (((t + (dir * 0.5 + hash(l.id)) * h) % h) + h) % h;
}

// ---------------------------------------------------------------- trains

const smooth = (k: number) => k * k * (3 - 2 * k);

/** Chainage of a train `elapsed` seconds into a trip on profile `p`. */
export function chainageAt(l: Line, p: Profile, elapsed: number): number {
  const { arr, ds, delta } = p;
  const n = arr.length;
  const L = l.net.length;
  if (elapsed <= 0) return ds[0];
  let lo = 0, hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (arr[mid] <= elapsed) lo = mid; else hi = mid - 1;
  }
  const depart = arr[lo] + l.dwell;
  if (elapsed < depart) return ds[lo];
  const end = lo + 1 < n ? arr[lo + 1] : l.loop ? p.trip : depart;
  if (end <= depart) return ds[lo];
  const k = smooth(Math.min(1, (elapsed - depart) / (end - depart)));
  const d = ds[lo] + k * delta[lo];
  return l.loop ? ((d % L) + L) % L : d;
}

export interface TrainInfo { live: boolean; dest?: string; type?: string; delaySec?: number; number?: string }
/** A train at a point in time. `id` is stable while the train exists, so it can be followed. */
export interface TrainState { id: string; line: Line; d: number; dir: 0 | 1; info?: TrainInfo }

/** All trains on a line at `t` (seconds of day). */
export function trainsOn(l: Line, t: number, period: Period, out: TrainState[]) {
  if (!inService(t)) return;
  const h = l.headway[period] * 60;
  for (const dir of (l.oneWay ? [0] : [0, 1]) as (0 | 1)[]) {
    const p = l.prof[dir];
    const ph = phase(l, dir, t, h);
    for (let elapsed = ph; elapsed <= p.trip; elapsed += h) {
      // Trip identity = the slot it left the terminal in (stable while it runs).
      const slot = Math.round((t - elapsed) / h);
      out.push({ id: `${l.id}:${dir}:${slot}`, line: l, d: chainageAt(l, p, elapsed), dir });
    }
  }
}

// ---------------------------------------------------------------- departures

export interface Departure { line: Line; dir: 0 | 1; head: string; inSec: number; code?: string }

/** Next departures from a station, per line and direction. */
export function departures(net: Network, stationId: string, t: number, period: Period, perDir = 2): Departure[] {
  const out: Departure[] = [];
  if (!inService(t)) return out;
  for (const [lid, idx] of net.stopsAt[stationId] ?? []) {
    const l = net.line[lid];
    const h = l.headway[period] * 60;
    for (const dir of (l.oneWay ? [0] : [0, 1]) as (0 | 1)[]) {
      const p = l.prof[dir];
      const pos = p.order.indexOf(idx);
      if (!l.loop && pos === p.order.length - 1) continue; // terminal for this direction
      const ph = phase(l, dir, t, h);
      const wait = ((((p.arr[pos] + l.dwell - ph) % h) + h) % h);
      for (let k = 0; k < perDir; k++) out.push({ line: l, dir, head: l.heads[dir], inSec: wait + k * h, code: l.net.stops[idx].code });
    }
  }
  return out.sort((a, b) => a.inSec - b.inSec);
}

export function fareFor(op: Operator, km: number): number {
  return (op.fares.find((b) => km <= b.upToKm) ?? op.fares[op.fares.length - 1]).yen;
}
