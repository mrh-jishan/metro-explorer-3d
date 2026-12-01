/**
 * Place search via OpenStreetMap Nominatim (https://operations.osmfoundation.org/policies/nominatim/):
 * results are cached, requests are spaced ≥ 1.1 s apart, and the client
 * identifies itself generically. Biased to the city's bounding box.
 */
export interface GeoResult { name: string; nameLocal: string; lat: number; lon: number; kind: string; address: string }

const cache = new Map<string, GeoResult[]>();
let chain: Promise<unknown> = Promise.resolve();
let lastAt = 0;

export function geocode(q: string, viewbox: [number, number, number, number]): Promise<GeoResult[]> {
  const key = `${q.toLowerCase().trim()}|${viewbox.join(',')}`;
  const hit = cache.get(key);
  if (hit) return Promise.resolve(hit);
  const run = async () => {
    const wait = Math.max(0, lastAt + 1100 - Date.now());
    if (wait) await new Promise((r) => setTimeout(r, wait));
    lastAt = Date.now();
    const [s, w, n, e] = viewbox;
    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.search = new URLSearchParams({ format: 'jsonv2', q, countrycodes: 'jp', 'accept-language': 'en', limit: '6', namedetails: '1', viewbox: `${w},${n},${e},${s}`, bounded: '0' }).toString();
    const res = await fetch(url, { headers: { 'user-agent': 'metro-explorer/0.1 (self-hosted transit explorer)' }, signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`geocode ${res.status}`);
    const data = (await res.json()) as { name?: string; display_name: string; lat: string; lon: string; type?: string; category?: string; namedetails?: Record<string, string> }[];
    const out = data.map((d) => ({
      name: d.namedetails?.['name:en'] || d.name || d.display_name.split(',')[0],
      nameLocal: d.namedetails?.['name:ja'] || d.namedetails?.name || '',
      lat: +d.lat, lon: +d.lon,
      kind: (d.type ?? d.category ?? '').replace(/_/g, ' '),
      address: d.display_name.split(',').slice(1, 4).join(',').trim(),
    }));
    if (cache.size > 500) cache.delete(cache.keys().next().value!);
    cache.set(key, out);
    return out;
  };
  const p = chain.then(run, run);
  chain = p.catch(() => {});
  return p;
}
