import type { Period } from '../core/types';
import { fareFor, type Line, type Network } from './network';

/**
 * Journey planner: Dijkstra over a graph of station nodes and per-line
 * platform nodes. Boarding costs a walk plus half a headway (expected wait);
 * riding costs the timetable run time; changing lines means alighting and
 * boarding again, so transfers are naturally penalised.
 */
export interface Leg {
  line: Line;
  dir: 0 | 1;
  from: string;
  to: string;
  /** Stations passed, including both ends. */
  stops: string[];
  rideSec: number;
  waitSec: number;
  km: number;
  /** Reached by staying on board from the previous leg (through service). */
  through?: string;
}

export interface Journey {
  legs: Leg[];
  totalSec: number;
  fare: number;
  transfers: number;
  km: number;
  /** Walking between stops (e.g. bus stop ↔ station), seconds. */
  walkSec: number;
}

/** Weights that shape which route the search prefers. */
export interface PlanProfile {
  transferPenalty: number;
  highspeedPenalty: number;
  /** Seconds of "cost" per yen of base fare for each boarding (cheapest). */
  secPerYen: number;
  /** Extra cost multiplier for riding these lines (to find alternatives). */
  avoid?: ReadonlySet<string>;
  buses: boolean;
}

export const PROFILES = {
  fastest: { transferPenalty: 300, highspeedPenalty: 1800, secPerYen: 0, buses: true },
  fewestTransfers: { transferPenalty: 1500, highspeedPenalty: 1800, secPerYen: 0, buses: true },
  cheapest: { transferPenalty: 240, highspeedPenalty: 3600, secPerYen: 6, buses: true },
  railOnly: { transferPenalty: 300, highspeedPenalty: 1800, secPerYen: 0, buses: false },
} satisfies Record<string, PlanProfile>;

const WALK_TO_PLATFORM = 120;
const TRANSFER_WALK = 180;


interface Edge { to: number; cost: number; kind: 'board' | 'alight' | 'ride' | 'walk' | 'through'; note?: string; line?: string; dir?: 0 | 1; km?: number; sec?: number }

class Heap {
  private a: [number, number][] = [];
  push(n: number, p: number) {
    const a = this.a;
    a.push([p, n]);
    let i = a.length - 1;
    while (i > 0) {
      const j = (i - 1) >> 1;
      if (a[j][0] <= a[i][0]) break;
      [a[i], a[j]] = [a[j], a[i]];
      i = j;
    }
  }
  pop(): [number, number] | undefined {
    const a = this.a;
    if (!a.length) return;
    const top = a[0];
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m], a[i]];
        i = m;
      }
    }
    return [top[1], top[0]];
  }
}

export function planJourney(net: Network, fromId: string, toId: string, period: Period, profile: PlanProfile = PROFILES.fastest): Journey | null {
  if (fromId === toId || !net.station[fromId] || !net.station[toId]) return null;

  // Node ids: stations first, then one platform node per (line, direction, stop position).
  const ids = new Map<string, number>();
  const label: string[] = [];
  const node = (k: string) => {
    let n = ids.get(k);
    if (n === undefined) { n = label.length; ids.set(k, n); label.push(k); }
    return n;
  };
  net.stations.forEach((s) => node(`S|${s.id}`));
  const adj: Edge[][] = [];
  const add = (a: number, e: Edge) => (adj[a] ??= []).push(e);

  for (const l of net.lines) {
    if (l.mode === 'bus' && !profile.buses) continue;
    const wait = (l.headway[period] * 60) / 2;
    const boardExtra = (l.mode === 'highspeed' ? profile.highspeedPenalty : 0) + profile.secPerYen * (l.op?.fares[0]?.yen ?? 0);
    const rideMul = profile.avoid?.has(l.id) ? 2.5 : 1;
    for (const dir of (l.oneWay ? [0] : [0, 1]) as (0 | 1)[]) {
      const p = l.prof[dir];
      const n = p.order.length;
      const plat = p.order.map((_, pos) => node(`P|${l.id}|${dir}|${pos}`));
      for (let pos = 0; pos < n; pos++) {
        const st = node(`S|${l.net.stops[p.order[pos]].station}`);
        add(st, { to: plat[pos], cost: WALK_TO_PLATFORM + wait + boardExtra, kind: 'board', line: l.id, dir });
        add(plat[pos], { to: st, cost: 0, kind: 'alight' });
        const nextPos = pos + 1 < n ? pos + 1 : l.loop ? 0 : -1;
        if (nextPos < 0) continue;
        const run = (nextPos === 0 ? p.trip : p.arr[nextPos]) - p.arr[pos];
        add(plat[pos], { to: plat[nextPos], cost: run * rideMul, kind: 'ride', line: l.id, dir, km: Math.abs(p.delta[pos]) / 1000, sec: run });
      }
    }
  }

  // Walking links between nearby stops (bus stop ↔ station, stop ↔ stop).
  for (const w of net.walks ?? []) {
    const a = node(`S|${w.a}`), b = node(`S|${w.b}`);
    add(a, { to: b, cost: w.sec, kind: 'walk', sec: w.sec });
    add(b, { to: a, cost: w.sec, kind: 'walk', sec: w.sec });
  }

  // Through services: stay on board from line A at aStation onto line B at bStation,
  // only where the train keeps heading the same way (no reversals).
  for (const ts of net.through ?? []) {
    for (const [A, aSt, B, bSt] of [[ts.a, ts.aStation, ts.b, ts.bStation], [ts.b, ts.bStation, ts.a, ts.aStation]] as const) {
      const la = net.line[A], lb = net.line[B];
      if (!la || !lb) continue;
      for (const da of [0, 1] as const) {
        const pa = la.prof[da];
        const ia = pa.order.findIndex((i) => la.net.stops[i].station === aSt);
        if (ia <= 0) continue; // must arrive at aSt from a previous stop
        const prev = net.station[la.net.stops[pa.order[ia - 1]].station].pos, at = net.station[aSt].pos;
        for (const db of [0, 1] as const) {
          const pb = lb.prof[db];
          const ib = pb.order.findIndex((i) => lb.net.stops[i].station === bSt);
          if (ib < 0 || ib >= pb.order.length - 1) continue; // must depart bSt to a next stop
          const nb = net.station[lb.net.stops[pb.order[ib + 1]].station].pos, from = net.station[bSt].pos;
          const dot = (at[0] - prev[0]) * (nb[0] - from[0]) + (at[1] - prev[1]) * (nb[1] - from[1]);
          if (dot <= 0) continue;
          const na = ids.get(`P|${A}|${da}|${ia}`), nbn = ids.get(`P|${B}|${db}|${ib}`);
          if (na === undefined || nbn === undefined) continue;
          add(na, { to: nbn, cost: ts.sec, kind: 'through', line: B, dir: db, note: ts.note, sec: ts.sec });
        }
      }
    }
  }

  const start = node(`S|${fromId}`), goal = node(`S|${toId}`);
  const dist = new Float64Array(label.length).fill(Infinity);
  const prev = new Int32Array(label.length).fill(-1);
  const prevEdge: (Edge | null)[] = new Array(label.length).fill(null);
  dist[start] = 0;
  const heap = new Heap();
  heap.push(start, 0);
  while (true) {
    const top = heap.pop();
    if (!top) break;
    const [u, d] = top;
    if (d > dist[u]) continue;
    if (u === goal) break;
    for (const e of adj[u] ?? []) {
      // Transfers: boarding from a station we just alighted at costs an extra walk.
      const extra = e.kind === 'board' && (prevEdge[u]?.kind === 'alight' || prevEdge[u]?.kind === 'walk') ? TRANSFER_WALK - WALK_TO_PLATFORM + profile.transferPenalty : 0;
      const nd = d + e.cost + extra;
      if (nd < dist[e.to]) { dist[e.to] = nd; prev[e.to] = u; prevEdge[e.to] = e; heap.push(e.to, nd); }
    }
  }
  if (!Number.isFinite(dist[goal])) return null;

  // Rebuild the path into legs.
  const path: { node: number; edge: Edge }[] = [];
  for (let v = goal; v !== start; v = prev[v]) path.unshift({ node: v, edge: prevEdge[v]! });
  const legs: Leg[] = [];
  let cur: Leg | null = null;
  let walkSec = 0;
  const stationOf = (n: number) => {
    const k = label[n];
    if (k.startsWith('S|')) return k.slice(2);
    const [, lid, dir, pos] = k.split('|');
    const l = net.line[lid];
    return l.net.stops[l.prof[+dir as 0 | 1].order[+pos]].station;
  };
  for (let i = 0; i < path.length; i++) {
    const { node: v, edge } = path[i];
    if (edge.kind === 'board') {
      const l = net.line[edge.line!];
      const from = stationOf(v);
      cur = { line: l, dir: edge.dir!, from, to: from, stops: [from], rideSec: 0, waitSec: (l.headway[period] * 60) / 2, km: 0 };
    } else if (edge.kind === 'through' && cur) {
      // Same train continues on another line: close this leg, open the next without a wait.
      legs.push(cur);
      const l = net.line[edge.line!];
      const from = stationOf(v);
      cur = { line: l, dir: edge.dir!, from, to: from, stops: [from], rideSec: edge.sec ?? 0, waitSec: 0, km: 0, through: edge.note };
    } else if (edge.kind === 'walk') {
      walkSec += edge.sec ?? 0;
    } else if (edge.kind === 'ride' && cur) {
      cur.rideSec += edge.sec ?? edge.cost;
      cur.km += edge.km ?? 0;
      cur.to = stationOf(v);
      cur.stops.push(cur.to);
    } else if (edge.kind === 'alight' && cur) {
      legs.push(cur);
      cur = null;
    }
  }

  // Fares: consecutive legs on the same operator share one distance-based fare.
  let fare = 0;
  for (let i = 0; i < legs.length;) {
    const op = legs[i].line.op;
    let km = 0, j = i;
    while (j < legs.length && legs[j].line.op.id === op.id) km += legs[j++].km;
    fare += fareFor(op, km);
    i = j;
  }
  const km = legs.reduce((a, l) => a + l.km, 0);
  // Real door-to-platform time: walks, expected waits and rides (no preference costs).
  const totalSec = walkSec + legs.reduce((a, l, i) => a + (l.through ? 0 : i === 0 ? WALK_TO_PLATFORM : TRANSFER_WALK) + l.waitSec + l.rideSec, 0);
  if (!legs.length) return null;
  const transfers = legs.filter((l, i) => i > 0 && !l.through).length;
  return { legs, totalSec, fare, transfers, km, walkSec };
}

// ---------------------------------------------------------------- alternatives

export type OptionTag = 'fastest' | 'cheapest' | 'fewestTransfers';
export interface JourneyOption { journey: Journey; tags: OptionTag[]; key: string }

const signature = (j: Journey) => j.legs.map((l) => `${l.line.id}:${l.from}>${l.to}`).join('|');

/**
 * Several good ways to make the trip: fastest, cheapest, fewest transfers,
 * plus alternatives that avoid the lines of the best route (e.g. a parallel
 * line). Duplicates are removed and each option is labelled.
 */
export function planOptions(net: Network, fromId: string, toId: string, period: Period, includeBuses = true): JourneyOption[] {
  const base = includeBuses ? {} : { buses: false };
  const runs: (Journey | null)[] = [];
  const fastest = planJourney(net, fromId, toId, period, { ...PROFILES.fastest, ...base });
  runs.push(fastest);
  runs.push(planJourney(net, fromId, toId, period, { ...PROFILES.fewestTransfers, ...base }));
  runs.push(planJourney(net, fromId, toId, period, { ...PROFILES.cheapest, ...base }));
  if (includeBuses) runs.push(planJourney(net, fromId, toId, period, PROFILES.railOnly));
  if (fastest) {
    const avoid = new Set(fastest.legs.map((l) => l.line.id));
    runs.push(planJourney(net, fromId, toId, period, { ...PROFILES.fastest, ...base, avoid }));
    for (const id of avoid) runs.push(planJourney(net, fromId, toId, period, { ...PROFILES.fastest, ...base, avoid: new Set([id]) }));
  }
  const seen = new Map<string, Journey>();
  for (const j of runs) if (j && !seen.has(signature(j))) seen.set(signature(j), j);
  let list = [...seen.values()];
  if (!list.length) return [];
  // Drop options that are much slower than the best without being cheaper or simpler.
  const best = Math.min(...list.map((j) => j.totalSec));
  list = list.filter((j) => j.totalSec <= best * 1.6 + 600);
  const minT = Math.min(...list.map((j) => j.totalSec));
  const minF = Math.min(...list.map((j) => j.fare));
  const minX = Math.min(...list.map((j) => j.transfers));
  const opts = list.map((j) => {
    const tags: OptionTag[] = [];
    if (j.totalSec === minT) tags.push('fastest');
    if (j.fare === minF) tags.push('cheapest');
    if (j.transfers === minX) tags.push('fewestTransfers');
    return { journey: j, tags, key: signature(j) };
  });
  opts.sort((a, b) => a.journey.totalSec - b.journey.totalSec || a.journey.fare - b.journey.fare);
  return opts.slice(0, 5);
}
