/**
 * Building footprint tiles, fetched and trimmed on demand (no preprocessing).
 *
 *   GET /api/buildings/<source>/<x>/<y>    (web-mercator zoom 14)
 *     source 'nyc': NYC Open Data Building Footprints (measured roof heights)
 *     source 'osm': OpenStreetMap buildings via OpenFreeMap vector tiles
 *
 * Only the building layer is kept, polygons are clipped to the tile, and the
 * result is packed into a small binary the browser extrudes in a worker:
 *   per building: uint16 n, uint16 heightDm (0 = unknown), uint16 baseDm,
 *                 n × (uint16 u, uint16 v)  position inside the tile, 0..65535
 * Tiles are cached in memory and on disk (data-cache/tiles), so each upstream
 * tile is fetched once.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { VectorTile } from '@mapbox/vector-tile';
import Pbf from 'pbf';
import { CONFIG } from './config.ts';

export const Z = 14;
export type BuildingSource = 'nyc' | 'osm';
type Pt = [number, number]; // tile-normalised 0..1, y down
interface Bld { ring: Pt[]; h: number; base: number }

const CACHE_DIR = CONFIG.tilesDir;
const mem = new Map<string, Buffer>();
const inflight = new Map<string, Promise<Buffer>>();
let ofmTemplate: { url: string; at: number } | null = null;

const n2 = 2 ** Z;
const lonOf = (x: number) => (x / n2) * 360 - 180;
const latOf = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n2))) * 180) / Math.PI;
const uOf = (lon: number, x: number) => ((lon + 180) / 360) * n2 - x;
const vOf = (lat: number, y: number) => { const r = (lat * Math.PI) / 180; return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n2 - y; };

function area(r: Pt[]) { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return s / 2; }

/** Sutherland-Hodgman clip to the unit square, so neighbouring tiles never overlap. */
function clip(ring: Pt[]): Pt[] {
  let out = ring;
  const edges: [(p: Pt) => boolean, (a: Pt, b: Pt) => Pt][] = [
    [(p) => p[0] >= 0, (a, b) => [0, a[1] + ((b[1] - a[1]) * (0 - a[0])) / (b[0] - a[0])]],
    [(p) => p[0] <= 1, (a, b) => [1, a[1] + ((b[1] - a[1]) * (1 - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] >= 0, (a, b) => [a[0] + ((b[0] - a[0]) * (0 - a[1])) / (b[1] - a[1]), 0]],
    [(p) => p[1] <= 1, (a, b) => [a[0] + ((b[0] - a[0]) * (1 - a[1])) / (b[1] - a[1]), 1]],
  ];
  for (const [inside, cut] of edges) {
    const src = out; out = [];
    for (let i = 0; i < src.length; i++) {
      const a = src[(i + src.length - 1) % src.length], b = src[i];
      if (inside(b)) { if (!inside(a)) out.push(cut(a, b)); out.push(b); }
      else if (inside(a)) out.push(cut(a, b));
    }
    if (!out.length) break;
  }
  return out;
}

function pack(list: Bld[]): Buffer {
  const parts: Buffer[] = [];
  for (const b of list) {
    let ring = clip(b.ring);
    if (ring.length < 3) continue;
    // ~1 m² at z14 ≈ (1/2400)² of a tile: drop slivers.
    if (Math.abs(area(ring)) < 2e-6) continue;
    ring = ring.slice(0, 4000);
    const buf = Buffer.alloc(6 + ring.length * 4);
    buf.writeUInt16LE(ring.length, 0);
    buf.writeUInt16LE(Math.min(65535, Math.round(b.h * 10)), 2);
    buf.writeUInt16LE(Math.min(65535, Math.round(b.base * 10)), 4);
    ring.forEach(([u, v], i) => {
      buf.writeUInt16LE(Math.round(Math.max(0, Math.min(1, u)) * 65535), 6 + i * 4);
      buf.writeUInt16LE(Math.round(Math.max(0, Math.min(1, v)) * 65535), 8 + i * 4);
    });
    parts.push(buf);
  }
  return Buffer.concat(parts);
}

async function fromNyc(x: number, y: number): Promise<Bld[]> {
  const W = lonOf(x), E = lonOf(x + 1), N = latOf(y), S = latOf(y + 1);
  const where = encodeURIComponent(`within_box(the_geom, ${N}, ${W}, ${S}, ${E})`);
  const res = await fetch(`https://data.cityofnewyork.us/resource/5zhs-2jue.json?$select=the_geom,height_roof&$where=${where}&$limit=50000`, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`NYC Open Data ${res.status}`);
  const rows = (await res.json()) as { the_geom?: { coordinates: [number, number][][][] }; height_roof?: string }[];
  const out: Bld[] = [];
  for (const r of rows) {
    const h = Math.max(3, Number(r.height_roof ?? 0) * 0.3048);
    for (const poly of r.the_geom?.coordinates ?? []) {
      const ring = poly[0]?.slice(0, -1).map(([lon, lat]) => [uOf(lon, x), vOf(lat, y)] as Pt);
      if (ring && ring.length >= 3) out.push({ ring, h, base: 0 });
    }
  }
  return out;
}

async function fromOsm(x: number, y: number): Promise<Bld[]> {
  if (!ofmTemplate || Date.now() - ofmTemplate.at > 6 * 3600_000) {
    const tj = (await (await fetch('https://tiles.openfreemap.org/planet', { signal: AbortSignal.timeout(20_000) })).json()) as { tiles: string[] };
    ofmTemplate = { url: tj.tiles[0], at: Date.now() };
  }
  const url = ofmTemplate.url.replace('{z}', String(Z)).replace('{x}', String(x)).replace('{y}', String(y));
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`OpenFreeMap ${res.status}`);
  const layer = new VectorTile(new Pbf(new Uint8Array(await res.arrayBuffer()))).layers.building;
  const out: Bld[] = [];
  if (!layer) return out;
  for (let i = 0; i < layer.length; i++) {
    const f = layer.feature(i);
    if (f.type !== 3 || f.properties.hide_3d) continue;
    const h = Number(f.properties.render_height ?? 0);
    const base = Number(f.properties.render_min_height ?? 0);
    for (const r of f.loadGeometry()) {
      const ring = r.slice(0, -1).map((p) => [p.x / f.extent, p.y / f.extent] as Pt);
      if (ring.length >= 3 && area(ring) > 0) out.push({ ring, h, base }); // positive = exterior ring (MVT spec)
    }
  }
  return out;
}

export async function buildingTile(source: BuildingSource, x: number, y: number): Promise<Buffer> {
  const key = `${source}/${x}_${y}`;
  const hit = mem.get(key);
  if (hit) { mem.delete(key); mem.set(key, hit); return hit; }
  const file = `${CACHE_DIR}/${key}.bin`;
  if (existsSync(file)) { const b = readFileSync(file); remember(key, b); return b; }
  let p = inflight.get(key);
  if (!p) {
    p = (source === 'nyc' ? fromNyc(x, y) : fromOsm(x, y)).then((list) => {
      const b = pack(list);
      mkdirSync(`${CACHE_DIR}/${source}`, { recursive: true });
      writeFileSync(file, b);
      remember(key, b);
      return b;
    }).finally(() => inflight.delete(key));
    inflight.set(key, p);
  }
  return p;
}

function remember(key: string, b: Buffer) {
  mem.set(key, b);
  while (mem.size > 400) mem.delete(mem.keys().next().value!);
}
