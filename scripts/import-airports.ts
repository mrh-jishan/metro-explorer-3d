/**
 * OpenStreetMap → airport ground plans for the 3D map.
 *
 *   node scripts/import-airports.ts <city> [--refresh]
 *
 * For each airport of the city inside (or at the edge of) the map, queries
 * Overpass for runways, taxiways, aprons and terminals and writes
 * src/cities/<city>/airports.json in map metres (same projection as the rail
 * network). Raw responses are cached in data-cache/ (git-ignored).
 * Map data © OpenStreetMap contributors, ODbL.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { makeProjection, type XZ } from '../src/core/projection.ts';
import type { AirportPlan } from '../src/core/types.ts';

/** Airports drawn on each city's map: id, name, and an Overpass bbox (S,W,N,E). */
const AIRPORTS: Record<string, { id: string; bbox: string }[]> = {
  tokyo: [{ id: 'haneda', bbox: '35.515,139.74,35.575,139.83' }],
  nyc: [{ id: 'jfk', bbox: '40.615,-73.83,40.67,-73.74' }, { id: 'lga', bbox: '40.765,-73.895,40.788,-73.855' }],
  london: [{ id: 'lcy', bbox: '51.500,0.025,51.510,0.075' }],
  osaka: [{ id: 'itm', bbox: '34.770,135.425,34.800,135.450' }],
  seoul: [{ id: 'gmp', bbox: '37.545,126.77,37.575,126.82' }],
};

const city = process.argv[2];
const refresh = process.argv.includes('--refresh');
if (!city || !AIRPORTS[city]) throw new Error(`usage: node scripts/import-airports.ts <${Object.keys(AIRPORTS).join('|')}> [--refresh]`);
const { SOURCE } = await import(`../src/cities/${city}/source.ts`);
const proj = makeProjection(SOURCE.center);

const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
mkdirSync('data-cache', { recursive: true });

interface Way { type: 'way'; id: number; geometry?: { lat: number; lon: number }[]; tags?: Record<string, string> }

async function overpass(id: string, bbox: string): Promise<Way[]> {
  const file = `data-cache/airport-${id}.json`;
  if (!refresh && existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')).elements;
  const query = `[out:json][timeout:120];(way[aeroway~"^(runway|taxiway|apron|terminal)$"](${bbox}););out geom tags;`;
  for (let attempt = 0; attempt < 9; attempt++) {
    const url = ENDPOINTS[attempt % ENDPOINTS.length];
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'city-pack-importer/0.1' }, body: new URLSearchParams({ data: query }), signal: AbortSignal.timeout(150_000) });
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      const text = await res.text();
      if (!text.startsWith('{')) throw new Error('not JSON (server busy)');
      writeFileSync(file, text);
      return JSON.parse(text).elements;
    } catch (e) {
      console.warn(`  ${id} via ${new URL(url).host}: ${(e as Error).message}, retrying…`);
      await new Promise((r) => setTimeout(r, 5000 * (attempt + 1)));
    }
  }
  throw new Error(`overpass failed: ${id}`);
}

const r1 = (p: XZ): XZ => [Math.round(p[0] * 2) / 2, Math.round(p[1] * 2) / 2];
function simplify(pts: XZ[], tol: number): XZ[] {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]];
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1;
  let best = -1, bd = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs((pts[i][0] - a[0]) * dz - (pts[i][1] - a[1]) * dx) / len;
    if (d > bd) { bd = d; best = i; }
  }
  if (bd <= tol) return [a, b];
  return [...simplify(pts.slice(0, best + 1), tol).slice(0, -1), ...simplify(pts.slice(best), tol)];
}
/** Simplify a closed ring: split at the point farthest from the start, simplify both halves. */
function simplifyRing(ring: XZ[], tol: number): XZ[] {
  const pts = ring.slice(0, -1);
  if (pts.length < 4) return ring;
  let far = 1, fd = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]); if (d > fd) { fd = d; far = i; } }
  const a = simplify(pts.slice(0, far + 1), tol), b = simplify([...pts.slice(far), pts[0]], tol);
  return [...a.slice(0, -1), ...b];
}
const num = (v: string | undefined) => { const n = parseFloat(v ?? ''); return Number.isFinite(n) ? n : undefined; };

const out: AirportPlan[] = [];
for (const a of AIRPORTS[city]) {
  const ways = (await overpass(a.id, a.bbox)).filter((w) => w.type === 'way' && w.geometry && w.geometry.length > 1);
  const plan: AirportPlan = { id: a.id, runways: [], taxiways: [], aprons: [], terminals: [] };
  for (const w of ways) {
    const t = w.tags ?? {};
    const pts = w.geometry!.map((g) => proj.toXZ([g.lat, g.lon]) as XZ);
    const closed = pts.length > 3 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.5;
    if (t.aeroway === 'runway') {
      if (closed && t.area === 'yes') { plan.aprons.push(simplifyRing(pts, 2).map(r1)); continue; }
      const len = pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
      plan.runways.push({ pts: simplify(pts, 1).map(r1), w: num(t.width) ?? (len > 2900 ? 60 : 45), ref: t.ref });
    } else if (t.aeroway === 'taxiway') {
      if (closed && t.area === 'yes') { plan.aprons.push(simplifyRing(pts, 2).map(r1)); continue; }
      plan.taxiways.push({ pts: simplify(pts, 1.5).map(r1), w: Math.min(num(t.width) ?? 23, 30) });
    } else if (t.aeroway === 'apron' && closed) {
      plan.aprons.push(simplifyRing(pts, 2).map(r1));
    } else if (t.aeroway === 'terminal' && closed) {
      const h = num(t.height) ?? ((num(t['building:levels']) ?? 0) * 4.5 || 22);
      plan.terminals.push({ pts: simplifyRing(pts, 1.5).map(r1), h: Math.min(h, 60) });
    }
  }
  console.log(`${a.id}: ${plan.runways.length} runways, ${plan.taxiways.length} taxiways, ${plan.aprons.length} aprons, ${plan.terminals.length} terminals`);
  out.push(plan);
}
writeFileSync(`src/cities/${city}/airports.json`, JSON.stringify(out));
console.log(`wrote src/cities/${city}/airports.json (${(JSON.stringify(out).length / 1024).toFixed(0)} KB)`);
