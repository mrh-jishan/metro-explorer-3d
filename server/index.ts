/**
 * Metro Explorer server.
 *   - /api/rt/:city/...  realtime and timetable data (ODPT), key kept server-side
 *   - everything else    the built app from dist/ (production)
 *
 *   node --env-file-if-exists=.env server/index.ts
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { gzipSync } from 'node:zlib';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { CONFIG } from './config.ts';
import { REALTIME_CONFIGS } from './cities/tokyo.ts';
import { OdptCity } from './odpt/service.ts';
import { BusNetwork } from './odpt/bus.ts';
import { geocode } from './geocode.ts';
import { MtaCity } from './mta.ts';
import { TflCity } from './tfl.ts';
import { buildingTile } from './buildings.ts';
import { hubFor, type HubSource, type Vehicle } from './stream.ts';

const cities = new Map<string, OdptCity>();
const mtaCities = new Map<string, MtaCity>();
if (existsSync('src/cities/london/tfl-stops.json')) mtaCities.set('london', new TflCity(JSON.parse(readFileSync('src/cities/london/network.json', 'utf8')), 'src/cities/london/tfl-stops.json'));
if (existsSync('src/cities/nyc/mta-stops.json')) mtaCities.set('nyc', new MtaCity(JSON.parse(readFileSync('src/cities/nyc/network.json', 'utf8')), 'src/cities/nyc/mta-stops.json'));
const busNets = new Map<string, BusNetwork[]>();
const viewboxes = new Map<string, [number, number, number, number]>();
for (const [id, cfg] of Object.entries(REALTIME_CONFIGS)) {
  const network = JSON.parse(readFileSync(`src/cities/${id}/network.json`, 'utf8'));
  const c = new OdptCity(cfg, network);
  cities.set(id, c);
  c.loadStatic().catch((e) => console.error(`[odpt] ${id}: ${e.message}`));
  setInterval(() => c.loadStatic(true).catch((e) => console.error(`[odpt] refresh ${id}: ${e.message}`)), CONFIG.staticMaxAgeMs).unref();
  const [cLat, cLon] = network.center, kx = 111_320 * Math.cos((cLat * Math.PI) / 180), b = network.bounds;
  viewboxes.set(id, [cLat - b.maxZ / 110_574, cLon + b.minX / kx, cLat - b.minZ / 110_574, cLon + b.maxX / kx]);
  const buses = (cfg.buses ?? []).map((f) => new BusNetwork(f, network.center, network.bounds));
  busNets.set(id, buses);
  const loadBuses = () => Promise.all(buses.map((b) => b.load(id).catch((e) => console.error(`[odpt] buses ${id}: ${e.message}`))));
  loadBuses();
  setInterval(loadBuses, CONFIG.staticMaxAgeMs).unref();
}

/** Bus (and other) networks merged into one extra network for the app. */
function extraNetwork(id: string) {
  const nets = (busNets.get(id) ?? []).map((b) => b.network).filter((n) => !!n);
  if (!nets.length) return null;
  return {
    fetchedAt: nets.map((n) => n.fetchedAt).sort()[0],
    operators: nets.flatMap((n) => n.operators),
    lines: nets.flatMap((n) => n.lines),
    stations: nets.flatMap((n) => n.stations),
  };
}

let currentReq: IncomingMessage | null = null;
const json = (res: ServerResponse, status: number, body: unknown, maxAge = 0) => {
  const raw = Buffer.from(JSON.stringify(body));
  const gzip = raw.length > 2048 && /\bgzip\b/.test(String(currentReq?.headers['accept-encoding'] ?? ''));
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': maxAge ? `public, max-age=${maxAge}` : 'no-store',
    ...(gzip ? { 'content-encoding': 'gzip', vary: 'accept-encoding' } : {}),
  });
  res.end(gzip ? gzipSync(raw) : raw);
};

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };

function serveStatic(path: string, res: ServerResponse) {
  const root = normalize(CONFIG.distDir);
  let file = normalize(join(root, decodeURIComponent(path)));
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(root, 'index.html'); // SPA fallback
  if (!existsSync(file)) { res.writeHead(404).end('Build the app first: npm run build'); return; }
  const immutable = file.includes(`${root}/assets/`);
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache' });
  res.end(readFileSync(file));
}

/** The whole API as one request handler (used by the Node server below and by the Vercel function). */
export const handler = async (req: IncomingMessage, res: ServerResponse) => {
  currentReq = req;
  const url = new URL(req.url ?? '/', 'http://localhost');
  const bt = url.pathname.match(/^\/api\/buildings\/(nyc|osm)\/(\d{1,6})\/(\d{1,6})$/);
  if (bt) {
    try {
      const raw = await buildingTile(bt[1] as 'nyc' | 'osm', Number(bt[2]), Number(bt[3]));
      const gz = raw.length > 2048 && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''));
      res.writeHead(200, { 'content-type': 'application/octet-stream', 'cache-control': 'public, max-age=604800', ...(gz ? { 'content-encoding': 'gzip', vary: 'accept-encoding' } : {}) });
      return void res.end(gz ? gzipSync(raw) : raw);
    } catch (e) { return json(res, 502, { error: (e as Error).message }); }
  }
  const m = url.pathname.match(/^\/api\/rt\/([a-z-]+)\/([a-z]+)(?:\/([^/]+))?\/?$/);
  if (!m) {
    if (url.pathname.startsWith('/api/')) return json(res, 404, { error: 'not found' });
    return serveStatic(url.pathname, res);
  }
  const [, cityId, action, arg] = m;
  // Place search works for every city pack, with or without realtime data.
  if (action === 'geocode') {
    const q = (url.searchParams.get('q') ?? '').trim();
    if (q.length < 2 || q.length > 120) return json(res, 400, { error: 'query length' });
    let vb = viewboxes.get(cityId);
    if (!vb && /^[a-z-]+$/.test(cityId) && existsSync(`src/cities/${cityId}/network.json`)) {
      const n = JSON.parse(readFileSync(`src/cities/${cityId}/network.json`, 'utf8'));
      const kx = 111_320 * Math.cos((n.center[0] * Math.PI) / 180), b = n.bounds;
      vb = [n.center[0] - b.maxZ / 110_574, n.center[1] + b.minX / kx, n.center[0] - b.minZ / 110_574, n.center[1] + b.maxX / kx];
      viewboxes.set(cityId, vb);
    }
    if (!vb) return json(res, 404, { error: 'unknown city' });
    try { return json(res, 200, { results: await geocode(q, vb) }, 3600); } catch (e) { return json(res, 502, { error: (e as Error).message }); }
  }
  // Push delivery (Server-Sent Events): GET opens, POST .../stream/<id>?lines= sets the viewer's lines.
  if (action === 'stream') {
    const src = streamSource(cityId);
    if (!src) return json(res, 404, { error: `no realtime data for ${cityId}` });
    const hub = hubFor(cityId, () => src);
    if (req.method === 'POST' && arg) {
      const l = url.searchParams.get('lines');
      return hub.setLines(arg, l === null || l === '*' ? null : l.split(',').filter(Boolean).slice(0, 2000)) ? json(res, 200, { ok: true }) : json(res, 404, { error: 'unknown stream' });
    }
    return hub.open(req, res);
  }
  // New York: MTA GTFS-realtime (live positions + predicted arrivals).
  const mta = mtaCities.get(cityId);
  if (mta) {
    try {
      switch (action) {
        case 'status': return json(res, 200, { available: true, keyConfigured: true, feeds: mta.status(), lineColors: {}, staticFetchedAt: new Date().toISOString(), contactEmail: CONFIG.contactEmail, source: cityId === 'london' ? 'tfl' : 'mta' });
        case 'trains': return json(res, 200, await mta.trains());
        case 'alerts': return json(res, 200, { date: '', alerts: [] });
        case 'departures': return json(res, 200, { ...(await mta.departures(decodeURIComponent(arg ?? ''))), staticFetchedAt: '' }, 15);
        case 'buses': return json(res, 200, { date: '', valid: '', buses: [] });
        case 'network': return json(res, 200, { fetchedAt: '', operators: [], lines: [], stations: [] }, 600);
      }
    } catch (e) { return json(res, 502, { error: (e as Error).message }); }
  }
  const city = cities.get(cityId);
  if (!city) {
    // A city without a live feed: answer cleanly so the app simply simulates.
    if (action === 'status') return json(res, 200, { available: false, keyConfigured: false, feeds: [], lineColors: {}, staticFetchedAt: '', contactEmail: CONFIG.contactEmail }, 300);
    if (action === 'network') return json(res, 200, { fetchedAt: '', operators: [], lines: [], stations: [] }, 600);
    return json(res, 404, { error: `no realtime data for ${cityId}` });
  }
  try {
    switch (action) {
      case 'status':
        return json(res, 200, {
          available: true,
          keyConfigured: !!CONFIG.odptKey,
          feeds: city.status(),
          lineColors: city.lineColors,
          staticFetchedAt: city.staticFetchedAt,
          contactEmail: CONFIG.contactEmail,
        });
      case 'geocode': {
        const q = (url.searchParams.get('q') ?? '').trim();
        if (q.length < 2 || q.length > 120) return json(res, 400, { error: 'query length' });
        return json(res, 200, { results: await geocode(q, viewboxes.get(cityId)!) }, 3600);
      }
      case 'network': {
        const extra = extraNetwork(cityId);
        return extra ? json(res, 200, extra, 600) : json(res, 200, { fetchedAt: '', operators: [], lines: [], stations: [], loading: true });
      }
      case 'buses': {
        const all = await Promise.all((busNets.get(cityId) ?? []).map((b) => b.live().catch(() => null)));
        const ok = all.filter((x) => !!x);
        return json(res, 200, { date: ok.map((x) => x.date).sort().at(-1) ?? '', valid: ok.map((x) => x.valid).filter(Boolean).sort()[0] ?? '', buses: ok.flatMap((x) => x.buses) });
      }
      case 'trains':
        return json(res, 200, await city.trains());
      case 'alerts':
        return json(res, 200, await city.alerts());
      case 'departures':
        if (!arg) return json(res, 400, { error: 'station required' });
        if (arg.startsWith('bus-')) {
          for (const b of busNets.get(cityId) ?? []) {
            const r = await b.departures(decodeURIComponent(arg), REALTIME_CONFIGS[cityId].timezone).catch(() => null);
            if (r) return json(res, 200, { ...r, staticFetchedAt: b.network?.fetchedAt ?? '' }, 30);
          }
          return json(res, 404, { error: 'no timetable' });
        }
        return json(res, 200, { ...city.departures(decodeURIComponent(arg)), staticFetchedAt: city.staticFetchedAt }, 20);
      default:
        return json(res, 404, { error: 'unknown action' });
    }
  } catch (e) {
    console.error(e);
    return json(res, 502, { error: (e as Error).message });
  }
};

/** What a city's push stream carries (same data as the polling endpoints). */
function streamSource(cityId: string): HubSource | null {
  const asSnap = (p: { date: string; valid: string; trains: unknown[] }) => ({ date: p.date, valid: p.valid, items: p.trains as Vehicle[] });
  const mta = mtaCities.get(cityId);
  if (mta) return { trains: async () => asSnap(await mta.trains()) };
  const city = cities.get(cityId);
  if (!city) return null;
  const buses = busNets.get(cityId) ?? [];
  return {
    trains: async () => asSnap(await city.trains()),
    buses: buses.length ? async () => {
      const all = (await Promise.all(buses.map((b) => b.live().catch(() => null)))).filter((x) => !!x);
      return { date: all.map((x) => x.date).sort().at(-1) ?? '', valid: all.map((x) => x.valid).filter(Boolean).sort()[0] ?? '', items: all.flatMap((x) => x.buses) as unknown as Vehicle[] };
    } : undefined,
    alerts: () => city.alerts(),
  };
}

// Serverless hosts (Vercel) import `handler`; everywhere else, run a server.
if (!process.env.SERVERLESS) {
  createServer(handler).listen(CONFIG.port, () => {
    console.log(`Metro Explorer server on http://localhost:${CONFIG.port}`);
    console.log(`  ODPT key: ${CONFIG.odptKey ? 'configured' : 'not set (Toei public data only)'}`);
    if (!CONFIG.contactEmail) console.log('  CONTACT_EMAIL not set: the ODPT guideline requires a contact address in the app.');
  });
}
