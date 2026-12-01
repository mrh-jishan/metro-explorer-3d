/**
 * OpenStreetMap → city pack importer.
 *
 *   node scripts/import-osm.ts <city> [--refresh]
 *
 * Reads src/cities/<city>/source.ts (bbox, centre) and lines.ts (one OSM route
 * relation per line), queries the Overpass API and writes:
 *   src/cities/<city>/network.json   lines (track geometry + stop chainage) and stations
 *   src/cities/<city>/terrain.json   roads, water, sea, islands, parks
 *
 * Raw Overpass responses are cached in data-cache/ (git-ignored).
 * Map data © OpenStreetMap contributors, ODbL.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { makeProjection, type LatLon, type XZ } from '../src/core/projection.ts';
import type { LineMeta, NetworkData, NetworkLine, Station, TerrainData, RoadClass } from '../src/core/types.ts';

const city = process.argv[2];
const refresh = process.argv.includes('--refresh');
if (!city) throw new Error('usage: node scripts/import-osm.ts <city> [--refresh]');

const { SOURCE } = await import(`../src/cities/${city}/source.ts`);
const { LINES, STATION_MERGES = [], STATION_NAME_FIXES = {} } = (await import(`../src/cities/${city}/lines.ts`)) as { LINES: LineMeta[]; STATION_MERGES?: [string, string][]; STATION_NAME_FIXES?: Record<string, string> };
const proj = makeProjection(SOURCE.center);
const [S, W, N, E] = SOURCE.bbox as [number, number, number, number];
const BB = `${S},${W},${N},${E}`;
const [minX, minZ] = proj.toXZ([N, W]);
const [maxX, maxZ] = proj.toXZ([S, E]);
const rect = { minX, minZ, maxX, maxZ };

// ---------------------------------------------------------------- overpass
const ENDPOINTS = [
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
mkdirSync('data-cache', { recursive: true });

interface OsmNode { type: 'node'; id: number; lat: number; lon: number; tags?: Record<string, string> }
interface OsmWay { type: 'way'; id: number; geometry?: { lat: number; lon: number }[]; tags?: Record<string, string> }
interface OsmMember { type: 'node' | 'way' | 'relation'; ref: number; role: string; lat?: number; lon?: number; geometry?: { lat: number; lon: number }[] }
interface OsmRel { type: 'relation'; id: number; members: OsmMember[]; tags?: Record<string, string> }
type OsmEl = OsmNode | OsmWay | OsmRel;

async function overpass(name: string, query: string): Promise<OsmEl[]> {
  const file = `data-cache/${city}-${name}.json`;
  if (!refresh && existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')).elements;
  for (let attempt = 0; attempt < 8; attempt++) {
    const url = ENDPOINTS[attempt % ENDPOINTS.length];
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'city-pack-importer/0.1' },
        body: new URLSearchParams({ data: `[out:json][timeout:240];${query}` }),
        signal: AbortSignal.timeout(200_000),
      });
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      const text = await res.text();
      writeFileSync(file, text);
      console.log(`  fetched ${name} (${(text.length / 1e6).toFixed(1)} MB)`);
      return JSON.parse(text).elements;
    } catch (e) {
      console.warn(`  ${name} via ${new URL(url).host}: ${(e as Error).message}, retrying…`);
      await new Promise((r) => setTimeout(r, 4000 * (attempt + 1)));
    }
  }
  throw new Error(`overpass failed: ${name}`);
}

// ---------------------------------------------------------------- geometry helpers
const ll = (p: { lat: number; lon: number }): LatLon => [p.lat, p.lon];
const key = (p: LatLon) => `${p[0].toFixed(7)},${p[1].toFixed(7)}`;
const same = (a: LatLon, b: LatLon) => key(a) === key(b);
const dist = (a: XZ, b: XZ) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const r1 = (p: XZ): XZ => [Math.round(p[0]), Math.round(p[1])];
const inRect = ([x, z]: XZ, pad = 0) => x >= rect.minX - pad && x <= rect.maxX + pad && z >= rect.minZ - pad && z <= rect.maxZ + pad;

function simplify(pts: XZ[], tol: number): XZ[] {
  if (pts.length < 3) return pts;
  // Closed rings: split at the farthest point so both halves have a real baseline.
  if (dist(pts[0], pts[pts.length - 1]) < 1) {
    let far = 1, best = -1;
    for (let i = 1; i < pts.length - 1; i++) { const d = dist(pts[0], pts[i]); if (d > best) { best = d; far = i; } }
    const a = simplify(pts.slice(0, far + 1), tol), b = simplify(pts.slice(far), tol);
    return [...a, ...b.slice(1)];
  }
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, az] = pts[a], [bx, bz] = pts[b];
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1;
    let best = -1, bi = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((pts[i][0] - ax) * dz - (pts[i][1] - az) * dx) / len;
      if (d > best) { best = d; bi = i; }
    }
    if (best > tol) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

function ringArea(r: XZ[]): number {
  let s = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]);
  return Math.abs(s / 2);
}

function pointInRing([x, z]: XZ, r: XZ[]): boolean {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i], [xj, zj] = r[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Joins ways that share endpoints into the longest possible chains (order-independent). */
function joinUnordered(ways: LatLon[][]): LatLon[][] {
  const pool = ways.filter((w) => w.length > 1).map((w) => [...w]);
  const out: LatLon[][] = [];
  while (pool.length) {
    let cur = pool.shift()!;
    let grew = true;
    while (grew && !same(cur[0], cur[cur.length - 1])) {
      grew = false;
      for (let i = 0; i < pool.length; i++) {
        const w = pool[i];
        const end = cur[cur.length - 1], start = cur[0];
        if (same(end, w[0])) cur = [...cur, ...w.slice(1)];
        else if (same(end, w[w.length - 1])) cur = [...cur, ...[...w].reverse().slice(1)];
        else if (same(start, w[w.length - 1])) cur = [...w, ...cur.slice(1)];
        else if (same(start, w[0])) cur = [...[...w].reverse(), ...cur.slice(1)];
        else continue;
        pool.splice(i, 1);
        grew = true;
        break;
      }
    }
    out.push(cur);
  }
  return out;
}

/** Joins ordered route-relation ways into one path, bridging small gaps. */
function joinOrdered(ways: LatLon[][]): LatLon[] {
  const segs: LatLon[][] = [];
  let cur: LatLon[] | null = null;
  let fresh = false;
  for (const w of ways) {
    if (w.length < 2) continue;
    if (!cur) { cur = [...w]; fresh = true; continue; }
    const end = cur[cur.length - 1];
    if (same(end, w[0])) cur.push(...w.slice(1));
    else if (same(end, w[w.length - 1])) cur.push(...[...w].reverse().slice(1));
    else if (fresh && same(cur[0], w[0])) { cur.reverse(); cur.push(...w.slice(1)); }
    else if (fresh && same(cur[0], w[w.length - 1])) { cur.reverse(); cur.push(...[...w].reverse().slice(1)); }
    else { segs.push(cur); cur = [...w]; fresh = true; continue; }
    fresh = false;
  }
  if (cur) segs.push(cur);
  // Orient each segment to continue from the previous one.
  const out: LatLon[] = [...segs[0]];
  for (let i = 1; i < segs.length; i++) {
    const s = segs[i];
    const end = proj.toXZ(out[out.length - 1]);
    const dA = dist(end, proj.toXZ(s[0])), dB = dist(end, proj.toXZ(s[s.length - 1]));
    if (i === 1 && segs[0].length && Math.min(dA, dB) > dist(proj.toXZ(out[0]), proj.toXZ(s[0])) && Math.min(dA, dB) > dist(proj.toXZ(out[0]), proj.toXZ(s[s.length - 1]))) out.reverse();
    const end2 = proj.toXZ(out[out.length - 1]);
    out.push(...(dist(end2, proj.toXZ(s[0])) <= dist(end2, proj.toXZ(s[s.length - 1])) ? s : [...s].reverse()));
  }
  return out;
}

function cumulative(path: XZ[]): number[] {
  const c = [0];
  for (let i = 1; i < path.length; i++) c.push(c[i - 1] + dist(path[i - 1], path[i]));
  return c;
}

/** Nearest point on segment i; returns [distance to p, chainage]. */
function onSegment(path: XZ[], cum: number[], i: number, p: XZ): [number, number] {
  const [ax, az] = path[i], [bx, bz] = path[i + 1];
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / l2));
  return [Math.hypot(p[0] - (ax + t * dx), p[1] - (az + t * dz)), cum[i] + t * Math.sqrt(l2)];
}

/** Chainage of each stop, searching forward so loops and repeated stations work. */
function chainages(path: XZ[], stops: XZ[]): number[] {
  const cum = cumulative(path);
  const out: number[] = [];
  let from = 0;
  for (const p of stops) {
    let bestD = Infinity, bestC = 0, bestI = from;
    // first close match going forward, refined to its local minimum
    for (let i = from; i < path.length - 1; i++) {
      const [d, c] = onSegment(path, cum, i, p);
      if (d < bestD) { bestD = d; bestC = c; bestI = i; }
      if (bestD < 80 && d > bestD + 200) break;
    }
    if (bestD > 400) {
      // fall back to a global search (out-of-order members)
      for (let i = 0; i < path.length - 1; i++) {
        const [d, c] = onSegment(path, cum, i, p);
        if (d < bestD) { bestD = d; bestC = c; bestI = i; }
      }
    }
    out.push(bestC);
    from = bestI;
  }
  return out;
}

function slicePath(path: XZ[], a: number, b: number): XZ[] {
  const cum = cumulative(path);
  const at = (d: number): XZ => {
    let i = cum.findIndex((c) => c >= d);
    if (i <= 0) return path[Math.max(0, i)];
    const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
    return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * t, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * t];
  };
  const out: XZ[] = [at(a)];
  for (let i = 0; i < path.length; i++) if (cum[i] > a && cum[i] < b) out.push(path[i]);
  out.push(at(b));
  return out;
}

const slug = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** Normalised local name: drops bracketed suffixes (（…）, 〈…〉) and unifies small/large ケ variants. */
const localKey = (s: string) => s.replace(/\s*[（(〈<].*?[)）〉>]\s*/g, '').replace(/[ヶヵ]/g, 'ケ').replace(/駅$/, '').trim();
const cleanEn = (s: string) => s.replace(/\s*\(.*?\)\s*/g, '').replace(/\s+Station$/i, '').trim();

// ---------------------------------------------------------------- network
console.log(`Importing ${city}…`);
const ids = LINES.map((l) => l.osm).join(',');
// Cache keys include a hash of the line list, so adding a line re-fetches only the route queries.
const idHash = [...ids].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
const routeEls = await overpass(`routes-${idHash}`, `relation(id:${ids});out geom;`);
const stopIds = [...new Set(routeEls.flatMap((e) => (e.type === 'relation' ? e.members.filter((m) => m.type === 'node').map((m) => m.ref) : [])))];
const stopEls = await overpass(`route-nodes-${idHash}`, `node(id:${stopIds.join(',')});out body;`);
// Tags of every track section, for tunnel / bridge intervals.
const wayIds = [...new Set(routeEls.flatMap((e) => (e.type === 'relation' ? e.members.filter((m) => m.type === 'way').map((m) => m.ref) : [])))];
const wayEls = await overpass(`route-ways-${idHash}`, `way(id:${wayIds.join(',')});out tags;`);
const wayTags = new Map<number, Record<string, string>>(wayEls.map((w) => [w.id, w.tags ?? {}]));
function grade(t: Record<string, string>): 'tunnel' | 'bridge' | null {
  const layer = Number(t.layer ?? 0);
  // Passages under station buildings (tunnel=building_passage, covered=yes) are at street level.
  if (t.tunnel === 'building_passage' || t.covered === 'yes') return null;
  if ((t.tunnel && t.tunnel !== 'no') || t.location === 'underground' || (layer < 0 && !t.bridge)) return 'tunnel';
  if ((t.bridge && t.bridge !== 'no') || layer > 0) return 'bridge';
  return null;
}
/** Chainage intervals covered by tunnel/bridge ways, projected onto the final path. */
function gradeIntervals(path: XZ[], members: OsmMember[], kind: 'tunnel' | 'bridge'): [number, number][] {
  const cum = cumulative(path);
  const out: [number, number][] = [];
  for (const m of members) {
    if (m.type !== 'way' || !m.geometry || grade(wayTags.get(m.ref) ?? {}) !== kind) continue;
    const pts = m.geometry.map((p) => proj.toXZ(ll(p)));
    const ds: number[] = [];
    for (const p of pts) {
      let best = Infinity, bc = 0;
      for (let i = 0; i < path.length - 1; i++) { const [d, c] = onSegment(path, cum, i, p); if (d < best) { best = d; bc = c; } }
      if (best < 60) ds.push(bc);
    }
    if (ds.length < 2) continue;
    const a = Math.min(...ds), b = Math.max(...ds);
    const wayLen = cumulative(pts).at(-1)!;
    if (b - a > wayLen * 2 + 50) continue; // ambiguous (e.g. loop seam)
    out.push([a, b]);
  }
  out.sort((x, y) => x[0] - y[0]);
  const merged: [number, number][] = [];
  for (const iv of out) {
    const last = merged[merged.length - 1];
    if (last && iv[0] <= last[1] + 40) last[1] = Math.max(last[1], iv[1]); else merged.push([iv[0], iv[1]]);
  }
  return merged.filter(([a, b]) => b - a > 30).map(([a, b]) => [Math.round(a), Math.round(b)]);
}

const nodeById = new Map<number, OsmNode>();
for (const e of stopEls) if (e.type === 'node') nodeById.set(e.id, e);

interface RawStop { name: string; en: string; pos: XZ; code?: string }
interface StationAcc { id: string; local: string; en: string; pts: XZ[]; lines: Set<string>; codes: Record<string, string> }
const stationsAcc: StationAcc[] = [];

function stationFor(s: RawStop, lineId: string): StationAcc {
  const k = localKey(s.name || s.en);
  let st = stationsAcc.find((x) => localKey(x.local) === k && dist(avg(x.pts), s.pos) < 800);
  if (!st) {
    st = { id: '', local: s.name, en: cleanEn(s.en || s.name), pts: [], lines: new Set(), codes: {} };
    stationsAcc.push(st);
  }
  if (!st.en || /[^\x00-ɏ]/.test(st.en)) st.en = cleanEn(s.en || st.en);
  st.pts.push(s.pos);
  st.lines.add(lineId);
  if (s.code) st.codes[lineId] = s.code;
  return st;
}
function avg(pts: XZ[]): XZ {
  return [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
}

const lineOut: (NetworkLine & { _stops: StationAcc[] })[] = [];
for (const meta of LINES) {
  const rel = routeEls.find((e): e is OsmRel => e.type === 'relation' && e.id === meta.osm);
  if (!rel) { console.warn(`  ! ${meta.id}: relation ${meta.osm} not found`); continue; }

  const trackWays = rel.members.filter((m) => m.type === 'way' && !/platform/.test(m.role) && m.geometry).map((m) => m.geometry!.map(ll));
  let path = simplify(joinOrdered(trackWays).map(proj.toXZ), 3);

  let stopMembers = rel.members.filter((m) => m.type === 'node' && /^stop/.test(m.role));
  if (!stopMembers.length) stopMembers = rel.members.filter((m) => m.type === 'node' && /station|halt|stop_position/.test(JSON.stringify(nodeById.get(m.ref)?.tags ?? {})));
  const raw: RawStop[] = stopMembers.map((m) => {
    const n = nodeById.get(m.ref);
    const t = n?.tags ?? {};
    const code = (t.ref ?? '').replace(/\s/g, '');
    return {
      name: t.name ?? t['name:ja'] ?? '',
      en: t['name:en'] ?? t['name:ja_rm'] ?? t['name:ja-Latn'] ?? '',
      pos: proj.toXZ([m.lat ?? n!.lat, m.lon ?? n!.lon]),
      code: /^[A-Z]{1,2}\d{2}$/.test(code) ? code : undefined,
    };
  }).filter((s) => s.name || s.en);
  // Collapse consecutive duplicates (stop_entry/exit pairs at the same station).
  const stops = raw.filter((s, i) => i === 0 || localKey(s.name) !== localKey(raw[i - 1].name));

  let d = chainages(path, stops.map((s) => s.pos));
  let keep = stops.map((s, i) => ({ s, d: d[i] }));

  if (meta.loop) {
    if (keep.length > 2 && localKey(keep[0].s.name) === localKey(keep[keep.length - 1].s.name)) keep.pop();
  } else {
    // Keep the contiguous in-bounds section, trimmed to 400 m beyond the end stops.
    const inside = keep.map((k) => inRect(k.s.pos, 500));
    const first = inside.indexOf(true), last = inside.lastIndexOf(true);
    if (first < 0) { console.warn(`  ! ${meta.id}: no stops inside bounds`); continue; }
    keep = keep.slice(first, last + 1);
    const total = cumulative(path).at(-1)!;
    const a = Math.max(0, keep[0].d - 400), b = Math.min(total, keep[keep.length - 1].d + 400);
    path = slicePath(path, a, b);
    keep = keep.map((k) => ({ ...k, d: k.d - a }));
  }
  // Enforce monotonic chainage (guards against bad projections).
  for (let i = 1; i < keep.length; i++) if (keep[i].d < keep[i - 1].d) keep[i].d = keep[i - 1].d + 1;

  const accs = keep.map((k) => stationFor(k.s, meta.id));
  const length = cumulative(path).at(-1)!;
  const trackMembers = rel.members.filter((m) => m.type === 'way' && !/platform/.test(m.role));
  const tunnels = gradeIntervals(path, trackMembers, 'tunnel');
  const bridges = gradeIntervals(path, trackMembers, 'bridge');
  lineOut.push({
    id: meta.id,
    path: path.map(r1),
    length: Math.round(length),
    stops: keep.map((k, i) => ({ station: '', d: Math.round(k.d), code: k.s.code ?? accs[i].codes[meta.id] })),
    tunnels,
    bridges,
    _stops: accs,
  });
  const pct = (iv: [number, number][]) => Math.round((iv.reduce((a, [x, y]) => a + y - x, 0) / length) * 100);
  console.log(`  ${meta.id.padEnd(4)} ${meta.name.padEnd(36)} ${String(keep.length).padStart(3)} stops  ${(length / 1000).toFixed(1).padStart(5)} km  tunnel ${String(pct(tunnels)).padStart(3)}%  viaduct ${String(pct(bridges)).padStart(3)}%`);
}

// Manual merges of differently-named interchange stations.
for (const [a, b] of STATION_MERGES) {
  const find = (n: string) => stationsAcc.find((s) => s.en.toLowerCase() === n.toLowerCase() || localKey(s.local) === localKey(n));
  const A = find(a), B = find(b);
  if (!A || !B) { console.warn(`  ! merge ${a} + ${b}: not found`); continue; }
  A.pts.push(...B.pts);
  B.lines.forEach((l) => A.lines.add(l));
  Object.assign(A.codes, B.codes);
  for (const l of lineOut) l._stops = l._stops.map((s) => (s === B ? A : s));
  stationsAcc.splice(stationsAcc.indexOf(B), 1);
}

for (const s of stationsAcc) {
  const fix = STATION_NAME_FIXES[localKey(s.local)];
  if (fix) s.en = fix;
  s.en = s.en.replace(/\s*・\s*/g, ' & ');
}

// Stable, unique ids.
const used = new Set<string>();
for (const s of stationsAcc) {
  let id = slug(s.en) || `st-${stationsAcc.indexOf(s)}`;
  if (used.has(id)) { let n = 2; while (used.has(`${id}-${n}`)) n++; id = `${id}-${n}`; }
  used.add(id);
  s.id = id;
}
const usedStations = new Set(lineOut.flatMap((l) => l._stops));
const stations: Station[] = stationsAcc.filter((s) => usedStations.has(s)).map((s) => ({
  id: s.id, name: s.en, nameLocal: localKey(s.local), pos: r1(avg(s.pts)), lines: [...s.lines], codes: s.codes,
}));
const lines: NetworkLine[] = lineOut.map(({ _stops, ...l }) => ({ ...l, stops: l.stops.map((st, i) => ({ ...st, station: _stops[i].id, ...(st.code ? {} : { code: undefined }) })) }));
for (const l of lines) for (const st of l.stops) if (!st.code) delete st.code;

const network: NetworkData = {
  generated: new Date().toISOString().slice(0, 10),
  center: SOURCE.center,
  bounds: { minX: Math.round(minX), maxX: Math.round(maxX), minZ: Math.round(minZ), maxZ: Math.round(maxZ) },
  lines,
  stations,
};

// ---------------------------------------------------------------- terrain
const roadEls = await overpass('roads', `way["highway"~"^(motorway|trunk|primary)$"](${BB});out geom;`);
const waterEls = await overpass('water', `(way["natural"="water"](${BB});relation["natural"="water"](${BB});way["waterway"="riverbank"](${BB});relation["waterway"="riverbank"](${BB}););out geom;`);
const coastEls = await overpass('coast', `way["natural"="coastline"](${BB});out geom;`);
const parkEls = await overpass('parks', `(way["leisure"~"^(park|garden)$"](${BB});relation["leisure"~"^(park|garden)$"](${BB});way["landuse"="forest"](${BB});way["natural"="wood"](${BB}););out geom;`);

// Roads: join consecutive ways of the same class to cut the vertex count.
const roadsByClass = new Map<RoadClass, LatLon[][]>();
for (const e of roadEls) {
  if (e.type !== 'way' || !e.geometry) continue;
  const c = e.tags!.highway as RoadClass;
  if (!roadsByClass.has(c)) roadsByClass.set(c, []);
  roadsByClass.get(c)!.push(e.geometry.map(ll));
}
const roads: TerrainData['roads'] = [];
for (const [c, ways] of roadsByClass) {
  for (const chain of joinUnordered(ways)) {
    const p = simplify(chain.map(proj.toXZ), c === 'primary' ? 8 : 6);
    if (cumulative(p).at(-1)! < 150 || !p.some((q) => inRect(q))) continue;
    roads.push({ c, p: p.map(r1) });
  }
}

/** Ways + multipolygon relations → polygons [outer, ...holes] in local metres. */
function polygons(els: OsmEl[], minArea: number, tol: number): XZ[][][] {
  const out: XZ[][][] = [];
  const pushRing = (outer: XZ[], holes: XZ[][]) => {
    if (ringArea(outer) < minArea || !outer.some((p) => inRect(p, 200))) return;
    out.push([simplify(outer, tol).map(r1), ...holes.filter((h) => ringArea(h) > minArea / 4).map((h) => simplify(h, tol).map(r1))]);
  };
  for (const e of els) {
    if (e.type === 'way' && e.geometry && e.geometry.length > 3 && same(ll(e.geometry[0]), ll(e.geometry[e.geometry.length - 1]))) {
      pushRing(e.geometry.map((p) => proj.toXZ(ll(p))), []);
    } else if (e.type === 'relation') {
      const outers = joinUnordered(e.members.filter((m) => m.type === 'way' && m.role !== 'inner' && m.geometry).map((m) => m.geometry!.map(ll)))
        .filter((r) => r.length > 3 && same(r[0], r[r.length - 1])).map((r) => r.map(proj.toXZ));
      const inners = joinUnordered(e.members.filter((m) => m.type === 'way' && m.role === 'inner' && m.geometry).map((m) => m.geometry!.map(ll)))
        .filter((r) => r.length > 3).map((r) => r.map(proj.toXZ));
      for (const o of outers) pushRing(o, inners.filter((h) => pointInRing(h[0], o)));
    }
  }
  return out;
}

// Sea: clip coastline chains to the bounding box and close them along its edge.
function seaPolygons(): { sea: XZ[][]; islands: XZ[][] } {
  const chains = joinUnordered(coastEls.filter((e): e is OsmWay => e.type === 'way' && !!e.geometry).map((w) => w.geometry!.map(ll))).map((c) => c.map(proj.toXZ));
  const islands = chains.filter((c) => c.length > 3 && dist(c[0], c[c.length - 1]) < 1 && c.some((p) => inRect(p)));
  const W = rect.maxX - rect.minX, H = rect.maxZ - rect.minZ;
  // Clockwise perimeter parameter (map view, north up): top → right → bottom → left.
  const perim = ([x, z]: XZ): number => {
    const e = 1e-6;
    if (Math.abs(z - rect.minZ) < e) return (x - rect.minX) / W;
    if (Math.abs(x - rect.maxX) < e) return 1 + (z - rect.minZ) / H;
    if (Math.abs(z - rect.maxZ) < e) return 2 + (rect.maxX - x) / W;
    return 3 + (rect.maxZ - z) / H;
  };
  const corner = (k: number): XZ => [[rect.minX, rect.minZ], [rect.maxX, rect.minZ], [rect.maxX, rect.maxZ], [rect.minX, rect.maxZ]][k % 4] as XZ;
  const clipT = (p: XZ, q: XZ): [number, number] | null => {
    let t0 = 0, t1 = 1;
    const dx = q[0] - p[0], dz = q[1] - p[1];
    for (const [pp, qq] of [[-dx, p[0] - rect.minX], [dx, rect.maxX - p[0]], [-dz, p[1] - rect.minZ], [dz, rect.maxZ - p[1]]]) {
      if (pp === 0) { if (qq < 0) return null; continue; }
      const t = qq / pp;
      if (pp < 0) { if (t > t1) return null; if (t > t0) t0 = t; } else { if (t < t0) return null; if (t < t1) t1 = t; }
    }
    return [t0, t1];
  };
  const lerp = (p: XZ, q: XZ, t: number): XZ => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];

  interface Piece { pts: XZ[]; tIn: number; tOut: number }
  const pieces: Piece[] = [];
  for (const c of chains) {
    if (islands.includes(c)) continue;
    let cur: XZ[] | null = null;
    for (let i = 0; i < c.length - 1; i++) {
      const tt = clipT(c[i], c[i + 1]);
      if (!tt) continue;
      const [t0, t1] = tt;
      const a = lerp(c[i], c[i + 1], t0), b = lerp(c[i], c[i + 1], t1);
      if (!cur) cur = [a];
      cur.push(b);
      if (t1 < 1) { if (cur.length > 1) pieces.push({ pts: cur, tIn: perim(cur[0]), tOut: perim(b) }); cur = null; }
    }
    if (cur && cur.length > 1) pieces.push({ pts: cur, tIn: perim(cur[0]), tOut: perim(cur[cur.length - 1]) });
  }
  const onEdge = (p: XZ) => [p[0] - rect.minX, rect.maxX - p[0], p[1] - rect.minZ, rect.maxZ - p[1]].some((v) => Math.abs(v) < 1e-6);
  const valid = pieces.filter((p) => onEdge(p.pts[0]) && onEdge(p.pts[p.pts.length - 1]));

  const build = (ps: Piece[]): XZ[][] => {
    const usedP = new Set<Piece>();
    const rings: XZ[][] = [];
    for (const p0 of ps) {
      if (usedP.has(p0)) continue;
      const ring: XZ[] = [...p0.pts];
      usedP.add(p0);
      let cur = p0;
      for (let guard = 0; guard < 500; guard++) {
        let next: Piece = p0, best = Infinity;
        for (const q of ps) {
          if (usedP.has(q) && q !== p0) continue;
          const gap = (q.tIn - cur.tOut + 4) % 4;
          if (gap < best) { best = gap; next = q; }
        }
        const end = cur.tOut + best;
        for (let k = Math.floor(cur.tOut) + 1; k <= end; k++) ring.push(corner(k));
        if (next === p0) break;
        ring.push(...next.pts);
        usedP.add(next);
        cur = next;
      }
      rings.push(ring);
    }
    return rings;
  };
  let sea = build(valid);
  const total = W * H;
  const seaArea = sea.reduce((a, r) => a + ringArea(r), 0);
  if (seaArea > total * 0.75) {
    // Coastline orientation is the other way around in this extract.
    sea = build(valid.map((p) => ({ pts: [...p.pts].reverse(), tIn: p.tOut, tOut: p.tIn })));
  }
  return { sea: sea.map((r) => simplify(r, 10).map(r1)), islands: islands.map((r) => simplify(r, 10).map(r1)) };
}

const { sea, islands } = seaPolygons();
const terrain: TerrainData & { sea: XZ[][]; land: XZ[][] } = {
  roads,
  water: polygons(waterEls, SOURCE.minWaterAreaM2, 5),
  parks: polygons(parkEls, SOURCE.minParkAreaM2, 6),
  rivers: [],
  sea,
  land: islands,
};

writeFileSync(`src/cities/${city}/network.json`, JSON.stringify(network));
writeFileSync(`src/cities/${city}/terrain.json`, JSON.stringify(terrain));
const kb = (o: unknown) => `${(JSON.stringify(o).length / 1024).toFixed(0)} KB`;
console.log(`\n${stations.length} stations, ${lines.length} lines → network.json (${kb(network)})`);
console.log(`${roads.length} roads, ${terrain.water.length} water, ${terrain.parks.length} parks, ${sea.length} sea, ${islands.length} islands → terrain.json (${kb(terrain)})`);
