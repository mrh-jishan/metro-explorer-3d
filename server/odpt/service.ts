import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { CONFIG } from '../config.ts';
import { serviceDay, type DayType } from '../japan-calendar.ts';
import type { CityRealtimeConfig, OperatorFeed } from '../cities/tokyo.ts';
import { odptGet, titleFromId, type OdptObject } from './client.ts';
import { classify, type LineState } from './status-text.ts';

// Minimal shapes of the generated city network (src/cities/<city>/network.json).
interface NetStop { station: string; d: number; code?: string }
interface NetLine { id: string; stops: NetStop[] }
interface NetStation { id: string; name: string; pos: [number, number]; lines: string[] }
interface Network { center: [number, number]; lines: NetLine[]; stations: NetStation[] }

// ---------------------------------------------------------------- public types (sent to the browser)
export interface LiveTrain {
  id: string;
  line: string;
  from: string;
  /** null while standing at `from` */
  to: string | null;
  dir: 0 | 1;
  delaySec: number;
  type: string;
  dest: string;
}
export interface TrainsPayload { date: string; valid: string; trains: LiveTrain[]; liveLines: string[] }
export interface Alert { line: string; state: LineState; textJa: string; textEn?: string; date: string }
export interface DepartureRow { time: string; inMin: number; dest: string; type: string; last: boolean }
export interface DepartureGroup { line: string; dir: 0 | 1; next: DepartureRow[] }

interface TtEntry { t: number; dest: string; type: string; last: boolean }
type TtIndex = Map<string, Map<string, Map<DayType | 'saturdayHoliday', [TtEntry[], TtEntry[]]>>>; // station → line → calendar → [dir0, dir1]

const camelWords = (s: string) => s.replace(/([a-z])([A-Z])/g, '$1 $2');
const typeLabel = (id?: unknown) => (typeof id === 'string' ? camelWords(id.split('.').pop() ?? '') : '');
const str = (v: unknown) => (typeof v === 'string' ? v : undefined);
const first = (v: unknown) => (Array.isArray(v) ? str(v[0]) : str(v));

/**
 * ODPT adapter for one city. Maps ODPT station/railway ids onto the app's own
 * ids, caches static data on disk, and serves small processed slices only
 * (never full raw datasets), as the Basic License requires.
 */
export class OdptCity {
  private readonly cfg: CityRealtimeConfig;
  private readonly net: Network;
  private readonly kx: number;
  private stationMap = new Map<string, string>(); // odpt station id → app station id
  private stationTitle = new Map<string, string>(); // odpt station id → English title
  private ascForward = new Map<string, boolean>(); // line → ODPT ascending direction equals our stop order
  private ascDirection = new Map<string, string>(); // line → ODPT ascending direction id
  private timetables: TtIndex = new Map();
  private feedOk = new Map<string, { stations: boolean; timetable: boolean; trains: boolean; alerts: boolean; error?: string }>();
  staticFetchedAt = '';
  lineColors: Record<string, string> = {};
  private trainsCache: { at: number; until: number; payload: TrainsPayload } | null = null;
  private alertsCache: { at: number; until: number; payload: { date: string; alerts: Alert[] } } | null = null;

  constructor(cfg: CityRealtimeConfig, network: Network) {
    this.cfg = cfg;
    this.net = network;
    this.kx = 111_320 * Math.cos((network.center[0] * Math.PI) / 180);
  }

  activeFeeds(): OperatorFeed[] {
    return this.cfg.feeds.filter((f) => f.source === 'public' || CONFIG.odptKey);
  }

  status() {
    return this.cfg.feeds.map((f) => ({
      operator: f.name,
      enabled: f.source === 'public' || !!CONFIG.odptKey,
      needsKey: f.source === 'key' && !CONFIG.odptKey,
      lines: Object.values(f.railways),
      ...(this.feedOk.get(f.operator) ?? { stations: false, timetable: false, trains: false, alerts: false }),
    }));
  }

  // ---------------------------------------------------------------- static data

  private cachePath(name: string) {
    mkdirSync(`${CONFIG.cacheDir}/${this.cfg.city}`, { recursive: true });
    return `${CONFIG.cacheDir}/${this.cfg.city}/${name}.json`;
  }

  /** Static datasets, cached on disk and refreshed daily. */
  private async staticData(feed: OperatorFeed, type: string, force: boolean): Promise<{ data: OdptObject[]; fetchedAt: string }> {
    const file = this.cachePath(`${feed.operator.split(':')[1]}-${type}`);
    if (!force && existsSync(file)) {
      const c = JSON.parse(readFileSync(file, 'utf8'));
      if (Date.now() - Date.parse(c.fetchedAt) < CONFIG.staticMaxAgeMs) return c;
    }
    const data = await odptGet(`odpt:${type}`, { 'odpt:operator': feed.operator }, feed.source, 180_000);
    const out = { fetchedAt: new Date().toISOString(), data };
    writeFileSync(file, JSON.stringify(out));
    return out;
  }

  async loadStatic(force = false) {
    const fetched: string[] = [];
    this.timetables = new Map();
    for (const feed of this.activeFeeds()) {
      const state = { stations: false, timetable: false, trains: false, alerts: false } as { stations: boolean; timetable: boolean; trains: boolean; alerts: boolean; error?: string };
      this.feedOk.set(feed.operator, state);
      try {
        const stations = await this.staticData(feed, 'Station', force);
        const railways = await this.staticData(feed, 'Railway', force);
        fetched.push(stations.fetchedAt);
        this.mapStations(feed, stations.data);
        this.mapRailways(feed, railways.data);
        state.stations = true;
        const tt = await this.staticData(feed, 'StationTimetable', force);
        fetched.push(tt.fetchedAt);
        this.indexTimetables(feed, tt.data);
        state.timetable = true;
      } catch (e) {
        state.error = (e as Error).message;
        console.warn(`[odpt] ${feed.name}: ${state.error}`);
      }
    }
    this.staticFetchedAt = fetched.sort()[0] ?? '';
  }

  private project(lat: number, lon: number): [number, number] {
    return [(lon - this.net.center[1]) * this.kx, -(lat - this.net.center[0]) * 110_574];
  }

  private mapStations(feed: OperatorFeed, data: OdptObject[]) {
    let matched = 0, missed: string[] = [];
    for (const s of data) {
      const id = str(s['owl:sameAs']);
      const line = feed.railways[str(s['odpt:railway']) ?? ''];
      const lat = s['geo:lat'], lon = s['geo:long'];
      if (!id) continue;
      const title = (s['odpt:stationTitle'] as Record<string, string> | undefined)?.en;
      if (title) this.stationTitle.set(id, title);
      if (!line || typeof lat !== 'number' || typeof lon !== 'number') continue;
      const [x, z] = this.project(lat, lon);
      const code = str(s['odpt:stationCode'])?.replace(/[^A-Z0-9]/gi, '');
      const lineStops = this.net.lines.find((l) => l.id === line)?.stops ?? [];
      // Nearest app station on the same line; a matching station code wins ties.
      let best: string | null = null, bestScore = Infinity;
      for (const st of lineStops) {
        const s2 = this.net.stations.find((x2) => x2.id === st.station);
        if (!s2) continue;
        const dist = Math.hypot(s2.pos[0] - x, s2.pos[1] - z);
        const score = dist - (code && st.code === code ? 300 : 0);
        if (dist < 900 && score < bestScore) { bestScore = score; best = s2.id; }
      }
      if (best) { this.stationMap.set(id, best); matched++; } else missed.push(id);
    }
    console.log(`[odpt] ${feed.name}: mapped ${matched} stations${missed.length ? `, unmatched: ${missed.slice(0, 8).join(', ')}` : ''}`);
  }

  private mapRailways(feed: OperatorFeed, data: OdptObject[]) {
    const known = new Set(data.map((r) => str(r['owl:sameAs'])));
    for (const rid of Object.keys(feed.railways)) if (!known.has(rid)) console.warn(`[odpt] ${feed.name}: railway ${rid} not in odpt:Railway`);
    for (const r of data) {
      const line = feed.railways[str(r['owl:sameAs']) ?? ''];
      if (!line) continue;
      const color = str(r['odpt:color']);
      if (color) this.lineColors[line] = color.toUpperCase();
      const order = (r['odpt:stationOrder'] as { 'odpt:index': number; 'odpt:station': string }[] | undefined) ?? [];
      const stops = this.net.lines.find((l) => l.id === line)?.stops ?? [];
      const idxOf = (odptStation: string) => stops.findIndex((s) => s.station === this.stationMap.get(odptStation));
      const mapped = order.map((o) => idxOf(o['odpt:station'])).filter((i) => i >= 0);
      if (mapped.length >= 2) this.ascForward.set(line, mapped[mapped.length - 1] > mapped[0]);
      const asc = str(r['odpt:ascendingRailDirection']);
      if (asc) this.ascDirection.set(line, asc);
    }
  }

  private dirFor(line: string, railDirection?: string): 0 | 1 {
    const asc = this.ascDirection.get(line);
    const fwd = this.ascForward.get(line) ?? true;
    const isAsc = railDirection === asc;
    return (isAsc === fwd ? 0 : 1);
  }

  private destName(odptId?: string): string {
    if (!odptId) return '';
    const ours = this.stationMap.get(odptId);
    if (ours) return this.net.stations.find((s) => s.id === ours)?.name ?? '';
    return this.stationTitle.get(odptId) ?? titleFromId(odptId);
  }

  private indexTimetables(feed: OperatorFeed, data: OdptObject[]) {
    const calKey: Record<string, DayType | 'saturdayHoliday'> = {
      'odpt.Calendar:Weekday': 'weekday', 'odpt.Calendar:Saturday': 'saturday', 'odpt.Calendar:Holiday': 'holiday', 'odpt.Calendar:SaturdayHoliday': 'saturdayHoliday',
    };
    let n = 0;
    for (const tt of data) {
      const line = feed.railways[str(tt['odpt:railway']) ?? ''];
      const station = this.stationMap.get(str(tt['odpt:station']) ?? '');
      const cal = calKey[str(tt['odpt:calendar']) ?? ''];
      if (!line || !station || !cal) continue;
      const dir = this.dirFor(line, str(tt['odpt:railDirection']));
      const rows = (tt['odpt:stationTimetableObject'] as Record<string, unknown>[] | undefined) ?? [];
      const entries: TtEntry[] = [];
      for (const r of rows) {
        const time = str(r['odpt:departureTime']) ?? str(r['odpt:arrivalTime']);
        if (!time) continue;
        const [h, m] = time.split(':').map(Number);
        entries.push({ t: (h < 3 ? h + 24 : h) * 60 + m, dest: this.destName(first(r['odpt:destinationStation'])), type: typeLabel(r['odpt:trainType']), last: r['odpt:isLast'] === true });
      }
      entries.sort((a, b) => a.t - b.t);
      const byLine = this.timetables.get(station) ?? new Map();
      this.timetables.set(station, byLine);
      const byCal = byLine.get(line) ?? new Map();
      byLine.set(line, byCal);
      const pair = byCal.get(cal) ?? [[], []];
      pair[dir] = entries;
      byCal.set(cal, pair);
      n++;
    }
    console.log(`[odpt] ${feed.name}: indexed ${n} station timetables`);
  }

  departures(stationId: string, perDir = 4): { serviceDay: string; dayType: DayType; groups: DepartureGroup[] } {
    const sd = serviceDay(this.cfg.timezone);
    const groups: DepartureGroup[] = [];
    const byLine = this.timetables.get(stationId);
    if (byLine) {
      for (const [line, byCal] of byLine) {
        const pair = byCal.get(sd.type) ?? (sd.type !== 'weekday' ? byCal.get('saturdayHoliday') : undefined) ?? byCal.get('weekday');
        if (!pair) continue;
        for (const dir of [0, 1] as const) {
          const next = pair[dir].filter((e) => e.t >= Math.floor(sd.minutes)).slice(0, perDir).map((e) => ({
            time: `${String(Math.floor(e.t / 60) % 24).padStart(2, '0')}:${String(e.t % 60).padStart(2, '0')}`,
            inMin: Math.max(0, Math.round(e.t - sd.minutes)),
            dest: e.dest, type: e.type, last: e.last,
          }));
          if (next.length) groups.push({ line, dir, next });
        }
      }
    }
    return { serviceDay: sd.date, dayType: sd.type, groups };
  }

  // ---------------------------------------------------------------- dynamic data

  /** Live trains, cached until the earliest dct:valid (guideline 2.1.2). */
  async trains(): Promise<TrainsPayload> {
    const now = Date.now();
    if (this.trainsCache && now < this.trainsCache.until) return this.trainsCache.payload;
    const trains: LiveTrain[] = [];
    let date = '', valid = '';
    for (const feed of this.activeFeeds()) {
      const state = this.feedOk.get(feed.operator);
      try {
        const data = await odptGet('odpt:Train', { 'odpt:operator': feed.operator }, feed.source === 'public' && CONFIG.odptKey ? 'key' : feed.source, 20_000);
        if (state) state.trains = data.length > 0;
        for (const t of data) {
          const line = feed.railways[str(t['odpt:railway']) ?? ''];
          const from = this.stationMap.get(str(t['odpt:fromStation']) ?? '');
          if (!line || !from) continue;
          const toRaw = str(t['odpt:toStation']);
          const to = toRaw ? this.stationMap.get(toRaw) ?? null : null;
          let dir = this.dirFor(line, str(t['odpt:railDirection']));
          if (to) {
            // When moving, derive direction from stop order (robust for loops/6-shapes).
            const stops = this.net.lines.find((l) => l.id === line)!.stops;
            const fi = stops.map((s, i) => (s.station === from ? i : -1)).filter((i) => i >= 0);
            const ti = stops.map((s, i) => (s.station === to ? i : -1)).filter((i) => i >= 0);
            let bestGap = Infinity;
            for (const a of fi) for (const b of ti) if (Math.abs(a - b) < bestGap) { bestGap = Math.abs(a - b); dir = b > a ? 0 : 1; }
          }
          trains.push({
            id: str(t['owl:sameAs']) ?? `${line}-${trains.length}`,
            line, from, to, dir,
            delaySec: typeof t['odpt:delay'] === 'number' ? (t['odpt:delay'] as number) : 0,
            type: typeLabel(t['odpt:trainType']),
            dest: this.destName(first(t['odpt:destinationStation'])),
          });
          const d = str(t['dc:date']) ?? '', v = str(t['dct:valid']) ?? '';
          if (d > date) date = d;
          if (v && (!valid || v < valid)) valid = v;
        }
      } catch (e) {
        if (state) { state.trains = false; state.error = (e as Error).message; }
      }
    }
    const liveLines = [...new Set(trains.map((t) => t.line))];
    const payload = { date, valid, trains, liveLines };
    const validMs = valid ? Date.parse(valid) : now + 30_000;
    // Refresh at least every 30 s, never serve past dct:valid.
    this.trainsCache = { at: now, until: Math.min(validMs, now + 30_000), payload };
    return payload;
  }

  async alerts(): Promise<{ date: string; alerts: Alert[] }> {
    const now = Date.now();
    if (this.alertsCache && now < this.alertsCache.until) return this.alertsCache.payload;
    const alerts: Alert[] = [];
    let date = '';
    for (const feed of this.activeFeeds()) {
      try {
        const data = await odptGet('odpt:TrainInformation', { 'odpt:operator': feed.operator }, feed.source, 20_000);
        const state = this.feedOk.get(feed.operator);
        if (state) state.alerts = data.length > 0;
        for (const a of data) {
          const line = feed.railways[str(a['odpt:railway']) ?? ''];
          if (!line) continue;
          const text = a['odpt:trainInformationText'] as Record<string, string> | undefined;
          const ja = text?.ja ?? '';
          const c = classify(ja);
          alerts.push({ line, state: c.state, textJa: ja, textEn: text?.en ?? c.en, date: str(a['dc:date']) ?? '' });
          if ((str(a['dc:date']) ?? '') > date) date = str(a['dc:date'])!;
        }
      } catch (e) {
        console.warn(`[odpt] alerts ${feed.name}: ${(e as Error).message}`);
      }
    }
    const payload = { date, alerts };
    this.alertsCache = { at: now, until: now + 60_000, payload };
    return payload;
  }
}
