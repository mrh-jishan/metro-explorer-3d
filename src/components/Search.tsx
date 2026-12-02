import { useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { cityId, cityPack, network } from '../state/city';
import { go } from '../state/ui';

interface Hit { kind: 'station' | 'bus' | 'place' | 'line' | 'geo'; id: string; title: string; sub: string; colors?: string[]; extra?: string }

/** One search for everything: stations, bus stops, lines, destinations, then any place (OSM). */
export function Search() {
  const q = useSignal('');
  const open = useSignal(false);
  const remote = useSignal<Hit[]>([]);
  const loading = useSignal(false);
  const active = useSignal(0);
  const input = useRef<HTMLInputElement>(null);
  const net = network.value, pack = cityPack.value;

  // "/" focuses search, like many map apps.
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === '/' && document.activeElement?.tagName !== 'INPUT') { e.preventDefault(); input.current?.focus(); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  // Place search (server → Nominatim), debounced.
  useEffect(() => {
    const term = q.value.trim();
    remote.value = [];
    if (term.length < 3 || !cityId.value) return;
    loading.value = true;
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/rt/${cityId.value}/geocode?q=${encodeURIComponent(term)}`);
        const d = (await r.json()) as { results: { name: string; nameLocal: string; lat: number; lon: number; kind: string; address: string }[] };
        if (q.value.trim() === term) remote.value = d.results.map((x) => ({ kind: 'geo', id: `${x.lat.toFixed(5)},${x.lon.toFixed(5)}`, title: x.name, sub: [x.kind, x.address].filter(Boolean).join(' · '), extra: x.nameLocal }));
      } catch { /* offline: local results only */ }
      loading.value = false;
    }, 450);
    return () => { clearTimeout(t); loading.value = false; };
  }, [q.value]);

  if (!net || !pack) return null;
  const term = q.value.trim().toLowerCase();
  const local: Hit[] = [];
  if (term) {
    const match = (s: string, l = '') => s.toLowerCase().includes(term) || (l && l.includes(q.value.trim()));
    for (const d of pack.destinations) if (match(d.name, d.nameLocal)) local.push({ kind: 'place', id: d.id, title: d.name, sub: `${d.kind[0].toUpperCase()}${d.kind.slice(1)} · ${d.nameLocal}` });
    const stations = net.stations.filter((s) => match(s.name, s.nameLocal));
    const isBus = (s: (typeof stations)[number]) => s.lines.every((l) => net.line[l]?.mode === 'bus');
    for (const s of stations.filter((x) => !isBus(x)).sort((a, b) => b.lines.length - a.lines.length).slice(0, 6)) {
      local.push({ kind: 'station', id: s.id, title: s.name, sub: `Station · ${s.nameLocal}`, colors: s.lines.slice(0, 6).map((l) => net.line[l]?.color ?? '#999') });
    }
    for (const l of net.lines.filter((x) => x.mode !== 'bus' && match(x.name, x.nameLocal)).slice(0, 3)) local.push({ kind: 'line', id: l.id, title: l.name, sub: `Line · ${l.op.name}`, colors: [l.color] });
    for (const s of stations.filter(isBus).slice(0, 3)) local.push({ kind: 'bus', id: s.id, title: s.name, sub: `Bus stop · ${s.lines.length} routes` });
  }
  // Don't repeat places we already have locally.
  const hits = [...local, ...remote.value.filter((r) => !local.some((l) => l.title.toLowerCase() === r.title.toLowerCase()))].slice(0, 12);
  const choose = (h: Hit) => {
    open.value = false;
    q.value = '';
    input.current?.blur();
    if (h.kind === 'geo') go('poi', h.id, encodeURIComponent(h.title));
    else go(h.kind === 'bus' ? 'station' : h.kind, h.id);
  };

  return (
    <div class="search">
      <input
        ref={input}
        type="search"
        placeholder={typeof matchMedia !== 'undefined' && matchMedia('(max-width: 720px)').matches ? 'Search…' : 'Search stations, places…  ( / )'}
        aria-label="Search"
        value={q.value}
        onInput={(e) => { q.value = e.currentTarget.value; open.value = true; active.value = 0; }}
        onFocus={() => (open.value = true)}
        onBlur={() => setTimeout(() => (open.value = false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); active.value = Math.min(hits.length - 1, active.value + 1); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); active.value = Math.max(0, active.value - 1); }
          else if (e.key === 'Enter' && hits[active.value]) choose(hits[active.value]);
          else if (e.key === 'Escape') { open.value = false; input.current?.blur(); }
        }}
      />
      {open.value && term && (
        <div class="search-list" role="listbox">
          {hits.map((h, i) => (
            <button key={h.kind + h.id} role="option" aria-selected={i === active.value} class={`search-hit${i === active.value ? ' on' : ''}`} onMouseDown={() => choose(h)}>
              <span class={`hit-ico k-${h.kind}`}>{h.kind === 'station' ? '🚉' : h.kind === 'bus' ? '🚌' : h.kind === 'line' ? '〰' : h.kind === 'place' ? '★' : '📍'}</span>
              <span class="hit-text"><b>{h.title}</b>{h.extra && <em>{h.extra}</em>}<small>{h.sub}</small></span>
              {h.colors && <span class="mini-badges">{h.colors.map((c, k) => <i key={k} style={{ background: c }} />)}</span>}
            </button>
          ))}
          {loading.value && <div class="search-more">Searching places…</div>}
          {!loading.value && !hits.length && <div class="search-more">No results</div>}
          {remote.value.length > 0 && <div class="search-attr">Place search © OpenStreetMap contributors</div>}
        </div>
      )}
    </div>
  );
}
