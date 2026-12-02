/**
 * Transport for London realtime (Unified API arrivals, no key at low request
 * rates). Each vehicle's upcoming arrivals become a "trip", so positions and
 * countdowns reuse the New York logic. Powered by TfL Open Data; contains OS
 * data © Crown copyright and database rights.
 */
import { MtaCity, type Net, type Trip } from './mta.ts';

const URLS = ['https://api.tfl.gov.uk/Mode/tube/Arrivals', 'https://api.tfl.gov.uk/Line/elizabeth/Arrivals'];

export class TflCity extends MtaCity {
  constructor(network: Net, stopsMapFile: string) {
    super(network, stopsMapFile);
    this.operatorName = 'Transport for London';
    this.timeZone = 'Europe/London';
  }

  protected override async refresh() {
    if (Date.now() - this.fetchedAt < 30_000) return;
    this.pending ??= (async () => {
      try {
        const parts = await Promise.all(URLS.map(async (u) => {
          const res = await fetch(u, { headers: { 'user-agent': 'metro-explorer/0.1' }, signal: AbortSignal.timeout(20_000) });
          return res.ok ? ((await res.json()) as unknown[]) : [];
        }));
        const rows = parts.flat() as { naptanId: string; lineId: string; vehicleId?: string; timeToStation: number; timestamp: string; direction?: string; platformName?: string; destinationName?: string }[];
        const byVehicle = new Map<string, Trip>();
        const now = Date.now() / 1000;
        let newest = '';
        for (const r of rows) {
          // Our two Northern line branches share TfL's 'northern' id: pick the one that serves this stop.
          const candidates = r.lineId === 'northern' ? ['northern', 'northern-bank'] : [r.lineId];
          const line = candidates.find((l) => this.map[l]?.[r.naptanId]);
          if (!line) continue;
          const station = this.map[line][r.naptanId];
          const key = `${r.lineId}:${r.vehicleId || r.destinationName}:${r.direction}`;
          const trip = byVehicle.get(key) ?? byVehicle.set(key, { id: `tfl.${key}`, route: line, stops: [], stoppedAt: null, dest: (r.destinationName ?? '').replace(/ (Underground|Rail) Station$/, '') || undefined }).get(key)!;
          trip.stops.push({ station, t: now + r.timeToStation, dirNS: r.direction === 'inbound' ? 'N' : 'S' });
          if (r.timeToStation < 20) trip.stoppedAt = station;
          if (r.timestamp > newest) newest = r.timestamp;
        }
        const trips = [...byVehicle.values()].filter((t) => t.stops.length);
        for (const t of trips) t.stops.sort((a, b) => a.t - b.t);
        if (trips.length) { this.trips = trips; this.ok = true; this.date = newest || new Date().toISOString(); }
      } catch { /* keep the last snapshot */ }
      this.fetchedAt = Date.now();
    })().finally(() => { this.pending = null; });
    await this.pending;
  }
}
