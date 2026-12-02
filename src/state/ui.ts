import { computed, effect, signal } from '@preact/signals';
import { cityPack, network } from './city';
import { period } from './sim';
import { planOptions, type Journey, type JourneyOption } from '../sim/planner';

// ---------------------------------------------------------------- routing
// Hash routes are city-scoped: #/{city}/{view}/{arg}/{arg2}

export type View = 'home' | 'explore' | 'station' | 'place' | 'line' | 'plan' | 'missions' | 'costs' | 'mission' | 'about' | 'poi' | 'play';
export interface Route { city?: string; view: View; args: string[] }

const VIEWS = new Set<View>(['explore', 'station', 'place', 'line', 'plan', 'missions', 'costs', 'mission', 'about', 'poi', 'play']);

export function parseHash(hash = location.hash): Route {
  const [city, v, ...args] = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  if (!city) return { view: 'home', args: [] };
  return { city, view: v && VIEWS.has(v as View) ? (v as View) : 'home', args };
}

export const route = signal<Route>(parseHash());
window.addEventListener('hashchange', () => (route.value = parseHash()));

export function href(view: View | '', ...args: (string | undefined)[]): string {
  const city = route.value.city ?? 'tokyo';
  return `#/${[city, view, ...args.filter(Boolean)].filter(Boolean).map((s) => encodeURIComponent(s!)).join('/')}`;
}
export function go(view: View | '', ...args: (string | undefined)[]) {
  const h = href(view, ...args);
  if (location.hash !== h) location.hash = h;
}

/** The view shown behind the mission overlay. */
let lastBase: Route = route.value.view === 'mission' ? { ...route.value, view: 'explore', args: [] } : route.value;
export const baseRoute = computed<Route>(() => {
  if (route.value.view !== 'mission') lastBase = route.value;
  return lastBase;
});

// ---------------------------------------------------------------- selection

export type Selection =
  | { kind: 'station'; id: string }
  | { kind: 'place'; id: string }
  | { kind: 'line'; id: string }
  | { kind: 'point'; id: string; lat: number; lon: number }
  | null;

export const selection = computed<Selection>(() => {
  const r = baseRoute.value;
  const id = r.args[0];
  if (!id) return null;
  if (r.view === 'station') return { kind: 'station', id };
  if (r.view === 'place') return { kind: 'place', id };
  if (r.view === 'line') return { kind: 'line', id };
  if (r.view === 'poi') { const [lat, lon] = id.split(',').map(Number); if (Number.isFinite(lat) && Number.isFinite(lon)) return { kind: 'point', id, lat, lon }; }
  return null;
});

// ---------------------------------------------------------------- map layers

export interface Layers { traffic: boolean; buildings: boolean; trains: boolean; buses: boolean; labels: boolean }
export const layers = signal<Layers>({ traffic: true, buildings: true, trains: true, buses: true, labels: true });
export const hiddenLines = signal<ReadonlySet<string>>(new Set());
export const hoveredLine = signal<string | null>(null);

export function toggleLine(id: string) {
  const s = new Set(hiddenLines.value);
  if (s.has(id)) s.delete(id); else s.add(id);
  hiddenLines.value = s;
}

// Reset per-city view state when the city changes.
effect(() => {
  cityPack.value;
  hiddenLines.value = new Set();
  hoveredLine.value = null;
});

// ---------------------------------------------------------------- planner

export const planFrom = computed(() => (baseRoute.value.view === 'plan' ? baseRoute.value.args[0] ?? null : null));
export const planTo = computed(() => (baseRoute.value.view === 'plan' ? baseRoute.value.args[1] ?? null : null));

export const planIncludeBuses = signal(true);
export const planChoice = signal(0);

export const journeyOptions = computed<JourneyOption[]>(() => {
  const net = network.value;
  const from = planFrom.value, to = planTo.value;
  if (!net || !from || !to || from === '-' || to === '-') return [];
  return planOptions(net, from, to, period.value, planIncludeBuses.value);
});

// A new search starts on the first (fastest) option.
effect(() => { planFrom.value; planTo.value; planIncludeBuses.value; planChoice.value = 0; });

export const journey = computed<Journey | null>(() => journeyOptions.value[Math.min(planChoice.value, journeyOptions.value.length - 1)]?.journey ?? null);

// ---------------------------------------------------------------- performance overlay
export interface PerfStats { fps: number; frameMs: number; calls: number; triangles: number; pixelRatio: number }
export const perfStats = signal<PerfStats | null>(null);
export const perfExpanded = signal(false);

/** One-shot map commands from UI buttons (handled by MapView). */
export const mapCommand = signal<{ type: 'overview' | 'zoomIn' | 'zoomOut'; n: number } | null>(null);
let cmdN = 0;
export const sendMap = (type: 'overview' | 'zoomIn' | 'zoomOut') => (mapCommand.value = { type, n: ++cmdN });
