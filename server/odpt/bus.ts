import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { CONFIG } from '../config.ts';
import { odptGet, type OdptObject, type Source } from './client.ts';
import { serviceDay } from '../japan-calendar.ts';

/**
 * Bus networks from ODPT (BusroutePattern + BusstopPole), converted into the
 * app's line/station model so buses work with the renderer, simulation,
 * departure boards and journey planner. Served at runtime (not stored in the
 * app bundle), as the ODPT Basic License does not allow redistribution.
 */
type XZ = [number, number];
interface Bounds { minX: number; maxX: number; minZ: number; maxZ: number }

export interface BusFeedConfig { operator: string; name: string; nameLocal: string; source: Source; fareYen: number; color: string }

export interface ExtraNetwork {
  fetchedAt: string;
  operators: { id: string; name: string; nameLocal: string; fares: { upToKm: number; yen: number }[] }[];
  lines: {
    meta: { id: string; osm: 0; name: string; nameLocal: string; badge: string; livery: { body: string; band: string }; operator: string; color: string; mode: 'bus'; oneWay: true; headway: Record<'peak' | 'day' | 'evening' | 'night', number>; speedKmh: number; dwellSec: number; cars: 1 };
    net: { id: string; path: XZ[]; length: number; stops: { station: string; d: number }[] };
  }[];
  stations: { id: string; name: string; nameLocal: string; pos: XZ; lines: string[]; codes: Record<string, string> }[];
}

export interface LiveBus { id: string; line: string; from: string; to: string | null; dir: 0; delaySec: number; type: string; dest: string; valid: string }

const str = (v: unknown) => (typeof v === 'string' ? v : undefined);
const fullToHalf = (s: string) => s.replace(/[０-９Ａ-Ｚａ-ｚ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
const stopId = (pole: string) => `bus-${pole.split(':').pop()!.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
const dist = (a: XZ, b: XZ) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function cumulative(p: XZ[]) {
  const c = [0];
  for (let i = 1; i < p.length; i++) c.push(c[i - 1] + dist(p[i - 1], p[i]));
  return c;
}

/** Chainage of stops along a path, searching forward (routes can loop back on themselves). */
function chainages(path: XZ[], stops: XZ[]): number[] {
  const cum = cumulative(path);
  const out: number[] = [];
  let from = 0;
  for (const p of stops) {
    let best = Infinity, bestC = cum[from] ?? 0, bestI = from;
    for (let i = from; i < path.length - 1; i++) {
      const [ax, az] = path[i], [bx, bz] = path[i + 1];
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / l2));
      const d = Math.hypot(p[0] - (ax + t * dx), p[1] - (az + t * dz));
      if (d < best) { best = d; bestC = cum[i] + t * Math.sqrt(l2); bestI = i; }
      if (best < 40 && d > best + 300) break;
    }
    out.push(bestC);
    from = bestI;
  }
  for (let i = 1; i < out.length; i++) if (out[i] <= out[i - 1]) out[i] = out[i - 1] + 1;
  return out;
}

function simplify(pts: XZ[], tol: number): XZ[] {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, az] = pts[a], [bx, bz] = pts[b];
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1;
    let best = -1, bi = -1;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((pts[i][0] - ax) * dz - (pts[i][1] - az) * dx) / len; if (d > best) { best = d; bi = i; } }
    if (best > tol) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

export class BusNetwork {
  private readonly feed: BusFeedConfig;
  private readonly center: [number, number];
  private readonly bounds: Bounds;
  private readonly kx: number;
  network: ExtraNetwork | null = null;
  /** busroute + direction → our line id, and ODPT pole → our stop id. */
  private routeLine = new Map<string, string>();
  private lineStops = new Map<string, { id: string; pos: XZ }[]>();
  private poleToStop = new Map<string, string>();
  private stopToPole = new Map<string, string>();
  private ttCache = new Map<string, { at: number; data: OdptObject[] }>();
  private calCache = new Map<string, Set<string>>();
  private polePos = new Map<string, XZ>();
  private stopName = new Map<string, string>();
  private liveCache: { until: number; payload: { date: string; valid: string; buses: LiveBus[] } } | null = null;

  constructor(feed: BusFeedConfig, center: [number, number], bounds: Bounds) {
    this.feed = feed;
    this.center = center;
    this.bounds = bounds;
    this.kx = 111_320 * Math.cos((center[0] * Math.PI) / 180);
  }

  private xz(lat: number, lon: number): XZ { return [(lon - this.center[1]) * this.kx, -(lat - this.center[0]) * 110_574]; }
  private inside([x, z]: XZ) { const b = this.bounds; return x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ; }

  private async staticData(type: string, city: string): Promise<OdptObject[]> {
    mkdirSync(`${CONFIG.cacheDir}/${city}`, { recursive: true });
    const file = `${CONFIG.cacheDir}/${city}/${this.feed.operator.split(':')[1]}-${type}.json`;
    if (existsSync(file)) {
      const c = JSON.parse(readFileSync(file, 'utf8'));
      if (Date.now() - Date.parse(c.fetchedAt) < CONFIG.staticMaxAgeMs) return c.data;
    }
    const data = await odptGet(`odpt:${type}`, { 'odpt:operator': this.feed.operator }, this.feed.source, 180_000);
    writeFileSync(file, JSON.stringify({ fetchedAt: new Date().toISOString(), data }));
    return data;
  }

  async load(city: string) {
    const [patterns, poles] = await Promise.all([this.staticData('BusroutePattern', city), this.staticData('BusstopPole', city)]);
    for (const p of poles) {
      const id = str(p['owl:sameAs']);
      if (!id || typeof p['geo:lat'] !== 'number' || typeof p['geo:long'] !== 'number') continue;
      this.polePos.set(id, this.xz(p['geo:lat'] as number, p['geo:long'] as number));
      const t = p.title as Record<string, string> | undefined;
      this.stopName.set(id, t?.en ?? str(p['dc:title']) ?? id);
      this.stopName.set(`${id}#ja`, t?.ja ?? str(p['dc:title']) ?? '');
    }
    // One representative pattern (most stops) per route and direction.
    const best = new Map<string, OdptObject>();
    for (const p of patterns) {
      const key = `${str(p['odpt:busroute'])}|${str(p['odpt:direction'])}`;
      const n = (p['odpt:busstopPoleOrder'] as unknown[] | undefined)?.length ?? 0;
      const prev = best.get(key);
      if (!prev || n > ((prev['odpt:busstopPoleOrder'] as unknown[] | undefined)?.length ?? 0)) best.set(key, p);
    }
    const stations = new Map<string, ExtraNetwork['stations'][number]>();
    const lines: ExtraNetwork['lines'] = [];
    for (const [key, p] of best) {
      const region = p['ug:region'] as { coordinates?: [number, number][] } | undefined;
      const order = ((p['odpt:busstopPoleOrder'] as { 'odpt:index': number; 'odpt:busstopPole': string }[] | undefined) ?? []).sort((a, b) => a['odpt:index'] - b['odpt:index']);
      if (!region?.coordinates || region.coordinates.length < 2 || order.length < 3) continue;
      const pathRaw = region.coordinates.map(([lon, lat]) => this.xz(lat, lon));
      const stopPts = order.map((o) => this.polePos.get(o['odpt:busstopPole'])).filter((x): x is XZ => !!x);
      if (stopPts.length < 3 || stopPts.filter((x) => this.inside(x)).length / stopPts.length < 0.7) continue;
      const path = simplify(pathRaw, 4);
      const ds = chainages(path, stopPts);
      const route = str(p['odpt:busroute'])!.split('.').pop()!;
      const dir = str(p['odpt:direction']) ?? '1';
      const id = `B-${route}-${dir}`;
      const title = fullToHalf(str(p['dc:title']) ?? route);
      const code = title.split(/\s+/)[0];
      const last = order[order.length - 1]['odpt:busstopPole'];
      const dest = this.stopName.get(last) ?? '';
      const stops: { station: string; d: number }[] = [];
      const lineStopList: { id: string; pos: XZ }[] = [];
      let si = 0;
      for (const o of order) {
        const pos = this.polePos.get(o['odpt:busstopPole']);
        if (!pos) continue;
        const sid = stopId(o['odpt:busstopPole']);
        this.poleToStop.set(o['odpt:busstopPole'], sid);
        this.stopToPole.set(sid, o['odpt:busstopPole']);
        stops.push({ station: sid, d: Math.round(ds[si++]) });
        lineStopList.push({ id: sid, pos });
        const st = stations.get(sid) ?? { id: sid, name: this.stopName.get(o['odpt:busstopPole']) ?? sid, nameLocal: this.stopName.get(`${o['odpt:busstopPole']}#ja`) ?? '', pos: [Math.round(pos[0]), Math.round(pos[1])] as XZ, lines: [], codes: {} };
        if (!st.lines.includes(id)) st.lines.push(id);
        stations.set(sid, st);
      }
      const length = Math.round(cumulative(path).at(-1)!);
      lines.push({
        meta: { id, osm: 0, name: `${code} for ${dest}`, nameLocal: title, badge: code, livery: { body: '#F1EDDF', band: '#3BA55C' }, operator: 'toei-bus', color: this.feed.color, mode: 'bus', oneWay: true, headway: { peak: 8, day: 12, evening: 15, night: 30 }, speedKmh: 24, dwellSec: 20, cars: 1 },
        net: { id, path: path.map(([x, z]) => [Math.round(x), Math.round(z)] as XZ), length, stops },
      });
      this.routeLine.set(key, id);
      this.lineStops.set(id, lineStopList);
    }
    this.network = {
      fetchedAt: new Date().toISOString(),
      operators: [{ id: 'toei-bus', name: this.feed.name, nameLocal: this.feed.nameLocal, fares: [{ upToKm: 999, yen: this.feed.fareYen }] }],
      lines,
      stations: [...stations.values()],
    };
    console.log(`[odpt] ${this.feed.name}: ${lines.length} route patterns, ${stations.size} stops`);
  }

  /** Nearest stop on a line to an ODPT pole (live buses may use a different pattern). */
  private stopOnLine(line: string, pole: string | undefined): string | null {
    if (!pole) return null;
    const direct = this.poleToStop.get(pole);
    const list = this.lineStops.get(line) ?? [];
    if (direct && list.some((s) => s.id === direct)) return direct;
    const p = this.polePos.get(pole);
    if (!p) return null;
    let best: string | null = null, bd = 250;
    for (const s of list) { const d = dist(s.pos, p); if (d < bd) { bd = d; best = s.id; } }
    return best;
  }

  /** Days a Toei "Specific" calendar applies to (fetched once, cached). */
  private async calendarDays(ids: string[]): Promise<void> {
    const missing = ids.filter((id) => !this.calCache.has(id));
    await Promise.all(missing.map(async (id) => {
      const data = await odptGet('odpt:Calendar', { 'owl:sameAs': id }, this.feed.source, 20_000).catch(() => []);
      this.calCache.set(id, new Set((data[0]?.['odpt:day'] as string[] | undefined) ?? []));
    }));
  }

  /** Scheduled departures at one stop today, from odpt:BusstopPoleTimetable (cached 6 h). */
  async departures(stopId: string, tz: string, perRoute = 3) {
    const pole = this.stopToPole.get(stopId);
    if (!pole) return null;
    let entry = this.ttCache.get(pole);
    if (!entry || Date.now() - entry.at > 6 * 3600_000) {
      entry = { at: Date.now(), data: await odptGet('odpt:BusstopPoleTimetable', { 'odpt:busstopPole': pole }, this.feed.source, 20_000) };
      this.ttCache.set(pole, entry);
    }
    const sd = serviceDay(tz);
    await this.calendarDays([...new Set(entry.data.map((t) => str(t['odpt:calendar'])!).filter(Boolean))]);
    const now = Math.floor(sd.minutes);
    const byLine = new Map<string, { time: string; inMin: number; dest: string; type: string; last: boolean }[]>();
    for (const t of entry.data) {
      if (!this.calCache.get(str(t['odpt:calendar']) ?? '')?.has(sd.date)) continue;
      for (const r of (t['odpt:busstopPoleTimetableObject'] as Record<string, unknown>[] | undefined) ?? []) {
        const time = str(r['odpt:departureTime']);
        if (!time) continue;
        const [h, m] = time.split(':').map(Number);
        const mins = (h < 3 ? h + 24 : h) * 60 + m;
        if (mins < now) continue;
        const pat = str(r['odpt:busroutePattern']) ?? '';
        const route = `odpt.Busroute:${pat.split(':')[1]?.split('.').slice(0, 2).join('.')}`;
        const line = this.routeLine.get(`${route}|${pat.split('.').pop()}`) ?? this.routeLine.get(`${str(t['odpt:busroute'])}|1`) ?? this.routeLine.get(`${str(t['odpt:busroute'])}|2`);
        if (!line) continue;
        const list = byLine.get(line) ?? byLine.set(line, []).get(line)!;
        list.push({ time: `${String(Math.floor(mins / 60) % 24).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`, inMin: mins - now, dest: str(r['odpt:destinationSign']) ?? '', type: r['odpt:isNonStepBus'] ? 'Low-floor' : 'Bus', last: false });
      }
    }
    const groups = [...byLine].map(([line, rows]) => ({ line, dir: 0 as const, next: rows.sort((a, b) => a.inMin - b.inMin).slice(0, perRoute) }));
    return { serviceDay: sd.date, dayType: sd.type, groups };
  }

  async live(): Promise<{ date: string; valid: string; buses: LiveBus[] }> {
    const now = Date.now();
    if (this.liveCache && now < this.liveCache.until) return this.liveCache.payload;
    // Prefer the keyed main API when a key is configured (may be fresher than the public mirror).
    const source = this.feed.source === 'public' && CONFIG.odptKey ? 'key' : this.feed.source;
    const data = await odptGet('odpt:Bus', { 'odpt:operator': this.feed.operator }, source, 20_000);
    const buses: LiveBus[] = [];
    let date = '', valid = '';
    for (const b of data) {
      const key = `${str(b['odpt:busroute'])}|${(str(b['odpt:busroutePattern']) ?? '').split('.').pop()}`;
      // Direction is the last segment of the pattern id (e.g. ...Ichi01.109.1).
      const line = this.routeLine.get(key);
      if (!line) continue;
      const from = this.stopOnLine(line, str(b['odpt:fromBusstopPole']));
      if (!from) continue;
      const to = this.stopOnLine(line, str(b['odpt:toBusstopPole']));
      const d = str(b['dc:date']) ?? '', v = str(b['dct:valid']) ?? '';
      buses.push({ id: str(b['owl:sameAs']) ?? `${line}-${buses.length}`, line, from, to: to && to !== from ? to : null, dir: 0, delaySec: 0, type: 'Bus', dest: '', valid: v });
      if (d > date) date = d;
      if (v > valid) valid = v; // latest validity; each bus carries its own
    }
    const payload = { date, valid, buses };
    // Upstream refreshes every ~30 s with a ~25 s validity: if what we got is already
    // past its dct:valid, try again soon rather than serving it for long.
    const v = valid ? Date.parse(valid) : now + 30_000;
    this.liveCache = { until: v > now ? Math.min(v, now + 30_000) : now + 4_000, payload };
    return payload;
  }
}
