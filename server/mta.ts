/**
 * MTA New York City Transit realtime (GTFS-realtime, no key required).
 * Trip updates become live train positions (between the last and next stop,
 * or standing at a stop) and real predicted arrivals for departure boards.
 * Data: MTA (https://new.mta.info/developers). Not endorsed by the MTA.
 */
import { readFileSync } from 'node:fs';
import GtfsRealtimeBindings from 'gtfs-realtime-bindings';

const FEEDS = ['', '-ace', '-bdfm', '-g', '-jz', '-l', '-nqrw'].map((s) => `https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs${s}`);

interface NetLine { id: string; stops: { station: string }[] }
export interface Net { lines: NetLine[]; stations: { id: string; name: string }[] }
export interface StopEta { station: string; t: number; dirNS: string }
export interface Trip { id: string; route: string; stops: StopEta[]; stoppedAt: string | null; dest?: string }

export class MtaCity {
  protected net: Net;
  protected map: Record<string, Record<string, string>>;
  protected trips: Trip[] = [];
  protected fetchedAt = 0;
  protected date = '';
  protected pending: Promise<void> | null = null;
  protected ok = false;
  readonly lines: string[];

  constructor(network: Net, stopsMapFile: string) {
    this.net = network;
    this.map = JSON.parse(readFileSync(stopsMapFile, 'utf8'));
    this.lines = network.lines.map((l) => l.id);
  }

  protected async refresh() {
    if (Date.now() - this.fetchedAt < 25_000) return;
    this.pending ??= (async () => {
      const trips: Trip[] = [];
      let newest = 0;
      await Promise.all(FEEDS.map(async (url) => {
        try {
          const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
          if (!res.ok) return;
          const feed = GtfsRealtimeBindings.transit_realtime.FeedMessage.decode(new Uint8Array(await res.arrayBuffer()));
          newest = Math.max(newest, Number(feed.header.timestamp ?? 0));
          const stopped = new Map<string, string>();
          for (const e of feed.entity) {
            const v = e.vehicle;
            if (v?.trip?.tripId && v.currentStatus === 1 && v.stopId) stopped.set(v.trip.tripId, v.stopId);
          }
          for (const e of feed.entity) {
            const tu = e.tripUpdate;
            const route = tu?.trip?.routeId;
            if (!tu || !route || !this.map[route]) continue;
            const stops: StopEta[] = [];
            for (const u of tu.stopTimeUpdate ?? []) {
              const sid = u.stopId ?? '';
              const st = this.map[route][sid.slice(0, -1)];
              const t = Number(u.arrival?.time ?? u.departure?.time ?? 0);
              if (st && t) stops.push({ station: st, t, dirNS: sid.slice(-1) });
            }
            if (!stops.length) continue;
            const sAt = stopped.get(tu.trip.tripId ?? '');
            trips.push({ id: `mta.${tu.trip.tripId}`, route, stops, stoppedAt: sAt ? this.map[route][sAt.slice(0, -1)] ?? null : null });
          }
        } catch { /* one feed failing must not break the rest */ }
      }));
      if (trips.length) { this.trips = trips; this.ok = true; this.date = new Date(newest * 1000).toISOString(); }
      this.fetchedAt = Date.now();
    })().finally(() => { this.pending = null; });
    await this.pending;
  }

  protected operatorName = 'MTA New York City Transit';
  protected timeZone = 'America/New_York';

  status() {
    return [{ operator: this.operatorName, enabled: true, needsKey: false, lines: this.lines, stations: true, timetable: true, trains: this.ok, alerts: false }];
  }

  /** Live positions in the app's format (same as the ODPT adapter). */
  async trains() {
    await this.refresh();
    const now = Date.now() / 1000;
    const name = new Map(this.net.stations.map((s) => [s.id, s.name]));
    const trains = [];
    for (const tr of this.trips) {
      const line = this.net.lines.find((l) => l.id === tr.route);
      if (!line) continue;
      const upcoming = tr.stops.filter((s) => s.t >= now - 20);
      const next = upcoming[0];
      if (!next) continue;
      const order = (id: string) => line.stops.findIndex((s) => s.station === id);
      const i1 = order(next.station);
      if (i1 < 0) continue;
      const after = upcoming.find((s) => order(s.station) >= 0 && s.station !== next.station);
      const i2 = after ? order(after.station) : -1;
      const step = i2 >= 0 ? Math.sign(i2 - i1) || 1 : next.dirNS === 'S' ? 1 : -1;
      const dir = (step > 0 ? 0 : 1) as 0 | 1;
      const standing = tr.stoppedAt === next.station || next.t - now < 15;
      const prev = line.stops[i1 - step]?.station;
      trains.push({
        id: tr.id, line: tr.route, dir, delaySec: 0, type: 'Local',
        dest: tr.dest ?? name.get(tr.stops[tr.stops.length - 1].station) ?? '',
        from: standing || !prev ? next.station : prev, to: standing || !prev ? null : next.station,
        valid: new Date((now + 90) * 1000).toISOString(),
      });
    }
    return { date: this.date, valid: new Date(Date.now() + 60_000).toISOString(), trains, liveLines: [...new Set(trains.map((t) => t.line))] };
  }

  /** Real predicted arrivals at a station, per route and direction. */
  async departures(stationId: string) {
    await this.refresh();
    const now = Date.now() / 1000;
    const name = new Map(this.net.stations.map((s) => [s.id, s.name]));
    const groups = new Map<string, { line: string; dir: 0 | 1; next: { time: string; inMin: number; dest: string; type: string; last: boolean }[] }>();
    for (const tr of this.trips) {
      const here = tr.stops.find((s) => s.station === stationId && s.t >= now - 30);
      if (!here) continue;
      const dest = tr.dest ?? name.get(tr.stops[tr.stops.length - 1].station) ?? '';
      const dir = (here.dirNS === 'S' ? 0 : 1) as 0 | 1;
      const key = `${tr.route}|${here.dirNS}`;
      const g = groups.get(key) ?? groups.set(key, { line: tr.route, dir, next: [] }).get(key)!;
      const d = new Date(here.t * 1000);
      g.next.push({ time: d.toLocaleTimeString('en-GB', { timeZone: this.timeZone, hour: '2-digit', minute: '2-digit', hour12: false }), inMin: Math.max(0, Math.round((here.t - now) / 60)), dest, type: 'Live', last: false });
    }
    for (const g of groups.values()) g.next = g.next.sort((a, b) => a.inMin - b.inMin).slice(0, 3);
    return { serviceDay: new Date().toISOString().slice(0, 10), dayType: 'live', groups: [...groups.values()] };
  }
}
