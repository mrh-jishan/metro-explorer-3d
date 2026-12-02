/**
 * Collision audit: samples every train across a day, places each car the way
 * the renderer does (ride mode), and counts cars from different trains that
 * overlap. Run: npm run check:collisions
 */
import { LINES, OPERATORS } from '../../src/cities/tokyo/lines';
import network from '../../src/cities/tokyo/network.json';
import { buildNetwork, trainsOn, type TrainState } from '../../src/sim/network';
import { dispatch } from '../../src/sim/dispatch';
import { PathSampler, M, smoothPath } from '../../src/engine/util';
import { TrackProfile, assignDepthLevels, solveCorridors } from '../../src/engine/track';

const net = buildNetwork({ lines: LINES, operators: OPERATORS, network, meta: { allNight: false } } as never);
const rail = net.lines.filter((l) => l.mode !== 'bus');
const levels = assignDepthLevels(rail.map((l) => ({ id: l.id, mode: l.mode, net: l.net })));
console.log('subway depth levels:', [...levels].map(([k, v]) => `${k}${v}`).join(' '));
const tracks = new Map(rail.map((l) => [l.id, new TrackProfile(l, new PathSampler(smoothPath(l.net.path.map(([x, z]) => [x * M, z * M] as [number, number]), 3, !!l.loop), l.net.length * M), 0.6, levels.get(l.id) ?? 0)]));
solveCorridors([...tracks.values()]);
for (const t of tracks.values()) t.setWorld(true);

const CAR = 1.95, GAP = 0.06, WIDTH = 0.3;
const tmp = [0, 0, 0];
let hits = 0, samples = 0;
const examples = new Map<string, number>();
const where = new Map<string, Map<string, number>>();
const nearest = (x: number, z: number) => { let b = '', bd = Infinity; for (const st of net.stations) { const d = (st.pos[0] * M - x) ** 2 + (st.pos[1] * M - z) ** 2; if (d < bd) { bd = d; b = st.name; } } return b; };
for (const period of ['peak', 'day'] as const) {
  for (let t = 6 * 3600; t < 23 * 3600; t += 37) {
    const trains: TrainState[] = [];
    for (const l of rail) trainsOn(l, t, period, trains);
    dispatch(trains);
    const cars: { id: string; line: string; x: number; z: number; y: number }[] = [];
    for (const tr of trains) {
      const tp = tracks.get(tr.line.id)!;
      const L = tp.sampler.length, sign = tr.dir ? -1 : 1;
      for (let i = 0; i < Math.min(tr.line.cars ?? 8, 16); i++) {
        let d = tr.d * M - sign * (i + 0.5) * (CAR + GAP);
        d = tr.line.loop ? ((d % L) + L) % L : Math.max(0, Math.min(L, d));
        tp.sampler.at(d, tmp);
        const lat = (tr.dir ? -0.5 : 0.5) + tp.latAt(d);
        cars.push({ id: tr.id, line: tr.line.id, x: tmp[0] + Math.sin(tmp[2]) * lat, z: tmp[1] + Math.cos(tmp[2]) * lat, y: tp.yAt(d) });
      }
    }
    const grid = new Map<string, typeof cars>();
    for (const c of cars) { const k = `${Math.floor(c.x)},${Math.floor(c.z)}`; (grid.get(k) ?? grid.set(k, []).get(k)!).push(c); }
    for (const c of cars) {
      const gx = Math.floor(c.x), gz = Math.floor(c.z);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const o of grid.get(`${gx + dx},${gz + dz}`) ?? []) {
        if (o.id <= c.id || Math.abs(o.y - c.y) > 0.5) continue;
        if (Math.hypot(o.x - c.x, o.z - c.z) < WIDTH) { hits++; const k = [c.line, o.line].sort().join('/'); examples.set(k, (examples.get(k) ?? 0) + 1); const w = where.get(k) ?? where.set(k, new Map()).get(k)!; const nn = nearest(c.x, c.z) + (Math.abs(c.y) > 0.5 ? (c.y < 0 ? ' (tunnel)' : ' (viaduct)') : ''); w.set(nn, (w.get(nn) ?? 0) + 1); }
      }
    }
    samples++;
  }
}
console.log(`samples ${samples}, overlapping car pairs ${hits}`);
[...examples].sort((a, b) => b[1] - a[1]).slice(0, 12).forEach(([k, v]) => console.log(`  ${k.padEnd(10)} ${v}   ${[...(where.get(k) ?? [])].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, c]) => `${n}:${c}`).join(', ')}`));
