import { computed, effect, signal } from '@preact/signals';
import { cityId, cityPack } from './city';

/**
 * Realtime data from our server (/api/rt/<city>/...), which proxies ODPT.
 * Follows the ODPT developer guideline: data is dropped once past its
 * dct:valid time, refreshed at least every 30 s, and its dc:date is shown.
 */
export interface FeedStatus { operator: string; enabled: boolean; needsKey: boolean; lines: string[]; stations: boolean; timetable: boolean; trains: boolean; alerts: boolean; error?: string }
export interface RtStatus { source?: 'odpt' | 'mta' | 'tfl'; available: boolean; keyConfigured: boolean; feeds: FeedStatus[]; lineColors: Record<string, string>; staticFetchedAt: string; contactEmail: string }
export interface LiveTrain { id: string; line: string; from: string; to: string | null; dir: 0 | 1; delaySec: number; type: string; dest: string; valid?: string }
export interface TrainsPayload { date: string; valid: string; trains: LiveTrain[]; liveLines: string[]; receivedAt: number }
export interface Alert { line: string; state: 'normal' | 'delay' | 'suspended' | 'info'; textJa: string; textEn?: string; date: string }
export interface DepartureRow { time: string; inMin: number; dest: string; type: string; last: boolean }
export interface DepartureGroup { line: string; dir: 0 | 1; next: DepartureRow[] }
export interface DeparturesPayload { serviceDay: string; dayType: string; groups: DepartureGroup[]; staticFetchedAt: string }

export const rtStatus = signal<RtStatus | null>(null);
export const rtTrains = signal<TrainsPayload | null>(null);
export const rtBuses = signal<TrainsPayload | null>(null);
export const rtAlerts = signal<{ date: string; alerts: Alert[] } | null>(null);
/** Follow the real clock and use live data where available. */
export const liveMode = signal(true);
const tick = signal(Date.now());

export const rtAvailable = computed(() => !!rtStatus.value?.available);
/** The city has no live feed at all (as opposed to the server being unreachable). */
export const noLiveFeed = computed(() => rtStatus.value?.available === false);

/** Live payload, only while fresh (never shown past dct:valid). */
export const freshTrains = computed(() => {
  const p = rtTrains.value;
  tick.value;
  if (!p || !liveMode.value) return null;
  const valid = Date.parse(p.valid);
  return Number.isFinite(valid) && Date.now() > valid + 5_000 ? null : p;
});

export const freshBuses = computed(() => {
  const p = rtBuses.value;
  tick.value;
  if (!p || !liveMode.value) return null;
  const valid = Date.parse(p.valid);
  return Number.isFinite(valid) && Date.now() > valid + 2_000 ? null : p;
});

/** The bus feed is active (recent response), even during brief gaps between valid snapshots. */
export const busFeedActive = computed(() => { tick.value; return !!rtBuses.value && liveMode.value && Date.now() - rtBuses.value.receivedAt < 90_000; });

/** Lines drawn from live data. With a live bus feed, every bus route is live (no invented buses). */
export const liveLines = computed<ReadonlySet<string>>(() => {
  const s = new Set(freshTrains.value?.liveLines ?? []);
  if (busFeedActive.value) for (const id of busLineIds.value) s.add(id);
  return s;
});
export const busLineIds = signal<string[]>([]);
export const timetableLines = computed<ReadonlySet<string>>(() => new Set((rtStatus.value?.feeds ?? []).filter((f) => f.timetable).flatMap((f) => f.lines)));
export const alertsByLine = computed(() => {
  const m = new Map<string, Alert>();
  for (const a of rtAlerts.value?.alerts ?? []) m.set(a.line, a);
  return m;
});

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(path, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json() as Promise<T>;
}

export function fetchDepartures(city: string, station: string) {
  return getJson<DeparturesPayload>(`/api/rt/${city}/departures/${encodeURIComponent(station)}`);
}

// ---------------------------------------------------------------- polling

let timers: number[] = [];
effect(() => {
  const city = cityId.value;
  const live = liveMode.value;
  timers.forEach((t) => { clearInterval(t); clearTimeout(t); });
  timers = [];
  rtTrains.value = null;
  rtBuses.value = null;
  if (!city) return;
  let stopped = false;
  const visible = () => document.visibilityState === 'visible';
  const pollTrains = async () => {
    if (!visible() || stopped) return;
    try {
      const p = await getJson<Omit<TrainsPayload, 'receivedAt'>>(`/api/rt/${city}/trains`);
      if (!stopped) rtTrains.value = { ...p, receivedAt: Date.now() };
    } catch { /* keep the last payload until it expires */ }
  };
  // Bus snapshots are valid ~25 s and refresh every ~30 s: poll again just after
  // each snapshot expires (min 3 s, max 10 s) so we stay inside the valid window.
  const pollBuses = async () => {
    if (stopped) return;
    let next = 10_000;
    if (visible()) {
      try {
        const p = await getJson<{ date: string; valid: string; buses: LiveTrain[] }>(`/api/rt/${city}/buses`);
        if (!stopped && p.buses.length) rtBuses.value = { date: p.date, valid: p.valid, trains: p.buses, liveLines: [...new Set(p.buses.map((b) => b.line))], receivedAt: Date.now() };
        const v = Date.parse(p.valid);
        if (Number.isFinite(v)) next = Math.max(3_000, Math.min(10_000, v - Date.now() + 1_000));
        busFailures = 0;
      } catch { next = Math.min(60_000, 5_000 * 2 ** busFailures++); }
    }
    if (!stopped) timers.push(window.setTimeout(pollBuses, next));
  };
  const pollAlerts = async () => {
    if (!visible() || stopped) return;
    try { const a = await getJson<{ date: string; alerts: Alert[] }>(`/api/rt/${city}/alerts`); if (!stopped) rtAlerts.value = a; } catch { /* optional */ }
  };
  let busFailures = 0;
  const connect = (attempt: number) => getJson<RtStatus>(`/api/rt/${city}/status`)
    .then((s) => {
      if (stopped) return;
      rtStatus.value = s;
      if (!s.available) return; // no live feed for this city: nothing to poll
      pollAlerts();
      timers.push(window.setInterval(pollAlerts, 60_000));
      if (live) {
        pollTrains(); pollBuses();
        timers.push(window.setInterval(pollTrains, 30_000));
      }
    })
    .catch(() => {
      if (stopped) return;
      rtStatus.value = null;
      // Realtime server offline: keep simulating, and check again later.
      timers.push(window.setTimeout(() => connect(attempt + 1), Math.min(60_000, 10_000 * (attempt + 1))));
    });
  connect(0);
  timers.push(window.setInterval(() => (tick.value = Date.now()), 2_000));
  return () => { stopped = true; };
});

// Official line colours from the operator (ODPT guideline 4: don't modify them).
effect(() => {
  const colors = rtStatus.value?.lineColors;
  const pack = cityPack.peek();
  if (!colors || !pack) return;
  const changed = pack.lines.some((l) => colors[l.id] && colors[l.id].toUpperCase() !== l.color.toUpperCase());
  if (changed) cityPack.value = { ...pack, lines: pack.lines.map((l) => (colors[l.id] ? { ...l, color: colors[l.id] } : l)) };
});
