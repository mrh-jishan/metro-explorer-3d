/**
 * Maps MTA GTFS parent stop ids (e.g. "127") to our station ids per route,
 * so realtime TripUpdates land on the right station. Writes src/cities/nyc/mta-stops.json.
 *   node scripts/nyc-stops.ts   (needs data-cache/mta/gtfs.zip from web.mta.info)
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const net = JSON.parse(readFileSync('src/cities/nyc/network.json', 'utf8'));
const csv = (name: string) => {
  const txt = execFileSync('unzip', ['-p', 'data-cache/mta/gtfs.zip', name], { maxBuffer: 1 << 28 }).toString();
  const [head, ...rows] = txt.trim().split(/\r?\n/);
  const cols = head.split(',');
  return rows.map((r) => Object.fromEntries(r.split(',').map((v, i) => [cols[i], v])));
};
const [lat0, lon0] = net.center;
const kx = 111_320 * Math.cos((lat0 * Math.PI) / 180);
const xz = (lat: number, lon: number) => [(lon - lon0) * kx, -(lat - lat0) * 110_574];
const stops = csv('stops.txt').filter((s) => s.location_type === '1' || !s.parent_station);
const byId = new Map<string, { x: number; z: number; name: string }>();
for (const s of stops) { const [x, z] = xz(+s.stop_lat, +s.stop_lon); byId.set(s.stop_id, { x, z, name: s.stop_name }); }

const station = new Map<string, { pos: [number, number] }>(net.stations.map((s: { id: string; pos: [number, number] }) => [s.id, s]));
const out: Record<string, Record<string, string>> = {}; // route -> gtfs parent -> station id
let matched = 0, total = 0;
for (const l of net.lines as { id: string; stops: { station: string }[] }[]) {
  out[l.id] = {};
  for (const [gid, g] of byId) {
    let best = '', bd = 350; // metres
    for (const st of l.stops) {
      const p = station.get(st.station)!.pos;
      const d = Math.hypot(p[0] - g.x, p[1] - g.z);
      if (d < bd) { bd = d; best = st.station; }
    }
    if (best) { out[l.id][gid] = best; matched++; }
  }
  total += l.stops.length;
}
writeFileSync('src/cities/nyc/mta-stops.json', JSON.stringify(out));
console.log(`mapped ${matched} (route, stop) pairs for ${Object.keys(out).length} routes (${total} route stops)`);
