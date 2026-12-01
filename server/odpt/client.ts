import { CONFIG } from '../config.ts';

export type Source = 'public' | 'key';
const BASE: Record<Source, string> = {
  public: 'https://api-public.odpt.org/api/v4/',
  key: 'https://api.odpt.org/api/v4/',
};

export type OdptObject = Record<string, unknown> & { 'owl:sameAs'?: string; 'dc:date'?: string; 'dct:valid'?: string };

/** GET an ODPT resource list. The key is only ever added server-side. */
export async function odptGet(type: string, params: Record<string, string>, source: Source, timeoutMs = 60_000): Promise<OdptObject[]> {
  if (source === 'key' && !CONFIG.odptKey) throw new Error('ODPT_KEY is not set');
  const url = new URL(`${BASE[source]}${type}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  if (source === 'key') url.searchParams.set('acl:consumerKey', CONFIG.odptKey);
  const res = await fetch(url, { headers: { 'user-agent': 'metro-explorer/0.1', accept: 'application/json' }, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`${type} ${res.status} ${res.statusText}`);
  const data = await res.json();
  if (!Array.isArray(data)) throw new Error(`${type}: unexpected response`);
  return data as OdptObject[];
}

/** Last path segment of an ODPT id, split into words: "HanedaAirportTerminal1and2" → "Haneda Airport Terminal 1 and 2". */
export function titleFromId(id: string): string {
  const last = id.split('.').pop() ?? id;
  return last.replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/([0-9])([a-zA-Z])/g, '$1 $2');
}
