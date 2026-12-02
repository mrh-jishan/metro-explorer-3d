/**
 * Maps TfL NaPTAN station ids (e.g. 940GZZLUOXC) to our station ids per line,
 * for live arrivals. Writes src/cities/london/tfl-stops.json.
 *   curl https://api.tfl.gov.uk/StopPoint/Mode/tube,elizabeth-line > data-cache/tfl/stops.json
 *   node scripts/london-stops.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';

const net = JSON.parse(readFileSync('src/cities/london/network.json', 'utf8'));
const raw = JSON.parse(readFileSync('data-cache/tfl/stops.json', 'utf8'));
const points: { naptanId: string; lat: number; lon: number; stopType: string }[] = raw.stopPoints ?? raw;
const [lat0, lon0] = net.center;
const kx = 111_320 * Math.cos((lat0 * Math.PI) / 180);
const station = new Map(net.stations.map((s: { id: string; pos: [number, number] }) => [s.id, s.pos]));
const out: Record<string, Record<string, string>> = {};
let n = 0;
for (const l of net.lines as { id: string; stops: { station: string }[] }[]) {
  out[l.id] = {};
  for (const p of points) {
    if (!/Station|MetroStation|RailStation/.test(p.stopType)) continue;
    const x = (p.lon - lon0) * kx, z = -(p.lat - lat0) * 110_574;
    let best = '', bd = 350;
    for (const st of l.stops) {
      const q = station.get(st.station) as [number, number];
      const d = Math.hypot(q[0] - x, q[1] - z);
      if (d < bd) { bd = d; best = st.station; }
    }
    if (best) { out[l.id][p.naptanId] = best; n++; }
  }
}
writeFileSync('src/cities/london/tfl-stops.json', JSON.stringify(out));
console.log(`mapped ${n} (line, stop) pairs`);
