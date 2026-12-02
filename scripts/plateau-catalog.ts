/**
 * Lists PLATEAU building tilesets (3D Tiles, LOD2, untextured) for a city's
 * wards and records their coverage region, so the app can stream only the
 * wards near the camera. Writes src/cities/<city>/plateau.json (URLs only;
 * the model data itself is streamed from the PLATEAU CDN at runtime).
 *
 *   node scripts/plateau-catalog.ts tokyo
 */
import { writeFileSync } from 'node:fs';

const city = process.argv[2] ?? 'tokyo';
const PREFIX: Record<string, string> = { tokyo: '131', osaka: '271', kyoto: '261' }; // Tokyo 23 wards 131xx, Osaka City wards 271xx

const res = await fetch('https://api.plateauview.mlit.go.jp/datacatalog/plateau-datasets');
const { datasets } = (await res.json()) as { datasets: Record<string, unknown>[] };
const picks = new Map<string, Record<string, unknown>>();
for (const d of datasets) {
  const code = String(d.ward_code ?? d.city_code ?? '');
  if (d.type_en !== 'bldg' || d.format !== '3D Tiles' || !code.startsWith(PREFIX[city])) continue;
  // Prefer LOD2 untextured, then LOD2 textured, then LOD1 (textures are replaced in the app anyway); newest first.
  const rank = (x: Record<string, unknown>) => (x.lod === '2' ? 20 : x.lod === '1' ? 10 : 0) + (x.texture === false ? 5 : 0) + Number(x.year) / 10000;
  const prev = picks.get(code);
  if (!prev || rank(d) > rank(prev)) picks.set(code, d);
}
const out = [];
for (const [code, d] of [...picks].sort()) {
  const ts = await (await fetch(String(d.url))).json();
  const r = ts.root.boundingVolume.region as number[];
  const deg = (x: number) => Math.round(((x * 180) / Math.PI) * 1e5) / 1e5;
  out.push({ code, name: d.ward ?? d.city, year: d.year, url: d.url, bbox: [deg(r[1]), deg(r[0]), deg(r[3]), deg(r[2])] }); // [south, west, north, east]
  console.log(`${code} ${d.ward ?? d.city} ${d.year} ok`);
}
writeFileSync(`src/cities/${city}/plateau.json`, JSON.stringify({ source: 'PLATEAU (MLIT) 3D city models, LOD2 buildings', generated: new Date().toISOString().slice(0, 10), tilesets: out }, null, 1));
console.log(`${out.length} tilesets → src/cities/${city}/plateau.json`);
