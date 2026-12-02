import { computed, signal } from '@preact/signals';
import type { CityPack } from '../core/types';
import { CITY_LIST, loadCityPack } from '../cities';
import { buildNetwork, type Network } from '../sim/network';

export const cityId = signal<string | null>(null);
export const cityPack = signal<CityPack | null>(null);
export const cityLoading = signal(false);
export const cityError = signal<string | null>(null);

/** Derived runtime network: rebuilt only when the pack changes. */
export const network = computed<Network | null>(() => (cityPack.value ? buildNetwork(cityPack.value) : null));

export const availableCities = CITY_LIST;

interface ExtraNetwork {
  fetchedAt: string;
  operators: CityPack['operators'];
  lines: { meta: CityPack['lines'][number]; net: CityPack['network']['lines'][number] }[];
  stations: CityPack['network']['stations'];
}

/** Networks served at runtime by our server (e.g. ODPT buses), merged into the pack. */
async function loadExtra(id: string, timeoutMs: number): Promise<ExtraNetwork | null> {
  try {
    const res = await fetch(`/api/rt/${id}/network`, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return null;
    const x = (await res.json()) as ExtraNetwork & { loading?: boolean };
    return x.lines?.length ? x : null;
  } catch { return null; }
}

function mergeExtra(pack: CityPack, extra: ExtraNetwork): CityPack {
  return {
    ...pack,
    operators: [...pack.operators, ...extra.operators.filter((o) => !pack.operators.some((p) => p.id === o.id))],
    lines: [...pack.lines, ...extra.lines.map((l) => l.meta)],
    network: { ...pack.network, lines: [...pack.network.lines, ...extra.lines.map((l) => l.net)], stations: [...pack.network.stations, ...extra.stations] },
    extraFetchedAt: extra.fetchedAt,
  };
}

export const busesAvailable = signal<boolean | null>(null);

let loadToken = 0;
export async function selectCity(id: string) {
  if (cityId.value === id && (cityPack.value || cityLoading.value)) return;
  const token = ++loadToken;
  cityId.value = id;
  cityLoading.value = true;
  cityError.value = null;
  try {
    const [pack, extra] = await Promise.all([loadCityPack(id), loadExtra(id, 6000)]);
    if (token !== loadToken) return;
    cityPack.value = extra ? mergeExtra(pack, extra) : pack;
    busesAvailable.value = !!extra;
    if (!extra) {
      // The server may still be building the bus network: try again shortly.
      setTimeout(async () => {
        const later = await loadExtra(id, 8000);
        if (later && token === loadToken && cityPack.value) { cityPack.value = mergeExtra(cityPack.value, later); busesAvailable.value = true; }
      }, 15_000);
    }
  } catch (e) {
    if (token === loadToken) cityError.value = (e as Error).message;
  } finally {
    if (token === loadToken) cityLoading.value = false;
  }
}
