import { makeProjection } from '../core/projection';
import type { Destination } from '../core/types';
import { type Network } from '../sim/network';
import { cityPack, network } from '../state/city';
import { period } from '../state/sim';
import { go, href } from '../state/ui';
import { LineBadge, MissionCard, Panel, mins, yen } from './common';
import { Departures } from './Departures';
import { startRide } from '../state/ride';
import { alertsByLine, liveLines } from '../state/realtime';

const KIND_LABEL: Record<string, string> = { sight: 'Sight', temple: 'Temple', shrine: 'Shrine', tower: 'Tower', district: 'District', park: 'Park', museum: 'Museum', airport: 'Airport', food: 'Food', shopping: 'Shopping' };
const WALK_M_PER_MIN = 80;

function nearestStations(net: Network, xz: [number, number], n = 3) {
  return net.stations
    .filter((s) => !s.lines.every((l) => net.line[l]?.mode === 'bus'))
    .map((s) => ({ s, d: Math.hypot(s.pos[0] - xz[0], s.pos[1] - xz[1]) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, n);
}

// ---------------------------------------------------------------- station
export function StationPanel({ id }: { id: string }) {
  const net = network.value, pack = cityPack.value;
  if (!net || !pack) return null;
  const s = net.station[id];
  if (!s) return <Panel onClose={() => go('explore')}><h2>Station not found</h2></Panel>;
  const guide = pack.stationGuides[id];
  const proj = makeProjection(pack.network.center);
  const nearby = pack.destinations
    .filter((d) => !d.offMap)
    .map((d) => ({ d, m: Math.hypot(...(proj.toXZ(d.pos).map((v, i) => v - s.pos[i]) as [number, number])) }))
    .filter((x) => x.m < 1500)
    .sort((a, b) => a.m - b.m);
  const missions = (guide?.missions ?? []).map((mid) => pack.missions.find((m) => m.id === mid)).filter(Boolean);

  return (
    <Panel onClose={() => go('explore')}>
      {(() => { const bus = s.lines.every((l) => net.line[l]?.mode === 'bus'); return <div class={`info-type ${bus ? 't-bus' : 't-station'}`}>{bus ? 'Bus stop' : 'Station'} · {s.lines.length} {bus ? 'route' : 'line'}{s.lines.length > 1 ? 's' : ''}</div>; })()}
      <h2>{s.name}</h2>
      <div class="info-jp">{s.nameLocal}</div>
      <div class="badges">{s.lines.map((lid) => net.line[lid] && <LineBadge key={lid} line={net.line[lid]} code={s.codes[lid]} />)}</div>
      <div class="plan-btns">
        <a class="btn ghost sm" href={href('plan', id, '-')}>Route from here</a>
        <a class="btn ghost sm" href={href('plan', '-', id)}>Route to here</a>
      </div>
      {guide?.blurb && <p>{guide.blurb}</p>}
      {missions.length > 0 && <div class="info-missions"><h3>Practise here</h3>{missions.map((m) => <MissionCard key={m!.id} mission={m!} compact />)}</div>}

      <Departures stationId={id} />

      {guide?.exits && (
        <>
          <h3>Key exits</h3>
          <div class="exits">{guide.exits.map((e) => <div key={e.name} class="exit"><span class="s-exit">{e.nameLocal} {e.name}</span><span>{e.to}</span></div>)}</div>
        </>
      )}
      {guide?.tips && <><h3>Tips for first-timers</h3><ul class="tips">{guide.tips.map((t) => <li key={t}>{t}</li>)}</ul></>}
      {nearby.length > 0 && (
        <>
          <h3>Nearby</h3>
          <div class="nearby">{nearby.map(({ d, m }) => <a key={d.id} href={href('place', d.id)}><b>{d.name}</b><span>{Math.max(1, Math.round(m / WALK_M_PER_MIN))} min walk</span></a>)}</div>
        </>
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------- destination
export function PlacePanel({ id }: { id: string }) {
  const net = network.value, pack = cityPack.value;
  if (!net || !pack) return null;
  const d: Destination | undefined = pack.destinations.find((x) => x.id === id);
  if (!d) return <Panel onClose={() => go('explore')}><h2>Place not found</h2></Panel>;
  const proj = makeProjection(pack.network.center);
  const near = d.offMap ? [] : nearestStations(net, proj.toXZ(d.pos));
  const missions = (d.missions ?? []).map((mid) => pack.missions.find((m) => m.id === mid)).filter(Boolean);
  return (
    <Panel onClose={() => go('explore')}>
      <div class={`info-type k-${d.kind}`}>{KIND_LABEL[d.kind] ?? d.kind}{d.offMap ? ' · outside the map' : ''}</div>
      <h2>{d.name}</h2>
      <div class="info-jp">{d.nameLocal}</div>
      <p>{d.blurb}</p>
      {missions.length > 0 && <div class="info-missions"><h3>Practise here</h3>{missions.map((m) => <MissionCard key={m!.id} mission={m!} compact />)}</div>}
      <dl class="facts">{Object.entries(d.facts).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {near.length > 0 && (
        <>
          <h3>Getting there</h3>
          <div class="nearby">
            {near.map(({ s, d: m }) => (
              <a key={s.id} href={href('station', s.id)}>
                <b>{s.name}</b>
                <span class="mini-badges">{s.lines.slice(0, 6).map((l) => <i key={l} style={{ background: net.line[l]?.color }} title={net.line[l]?.name} />)}</span>
                <span>{Math.max(1, Math.round(m / WALK_M_PER_MIN))} min walk</span>
              </a>
            ))}
          </div>
        </>
      )}
      <h3>Tips for first-timers</h3>
      <ul class="tips">{d.tips.map((t) => <li key={t}>{t}</li>)}</ul>
    </Panel>
  );
}

// ---------------------------------------------------------------- line
export function LinePanel({ id }: { id?: string }) {
  const net = network.value;
  if (!net) return null;
  const l = id ? net.line[id] : undefined;
  if (!l) {
    return (
      <Panel onClose={() => go('explore')}>
        <div class="info-type t-station">Network</div>
        <h2>All lines</h2>
        <p>Every line runs to a timetable in the simulation. Pick one to see its stations and service.</p>
        <div class="line-list">
          {net.lines.map((x) => (
            <a key={x.id} href={href('line', x.id)} class="line-item">
              <LineBadge line={x} />
              <span><b>{x.name}</b><small>{x.op.name} · {x.net.stops.length} stations · {(x.net.length / 1000).toFixed(1)} km</small></span>
            </a>
          ))}
        </div>
      </Panel>
    );
  }
  const p = period.value;
  const lap = l.prof[0].trip;
  return (
    <Panel onClose={() => go('line')}>
      <div class="info-type" style={{ background: l.color, color: '#fff' }}>{l.op.name}</div>
      <h2>{l.name}</h2>
      <div class="info-jp">{l.nameLocal}</div>
      <dl class="facts">
        <div><dt>Every</dt><dd>{l.headway[p]} min now ({l.headway.peak} min at rush hour)</dd></div>
        <div><dt>{l.loop ? 'Full loop' : 'End to end'}</dt><dd>≈ {mins(lap)} · {(l.net.length / 1000).toFixed(1)} km{l.loop ? '' : ' (within the map)'}</dd></div>
        <div><dt>Trains</dt><dd>{l.cars ?? 8} cars · {l.mode === 'highspeed' ? 'high-speed' : l.mode}</dd></div>
        <div><dt>Fares</dt><dd>From ≈ {yen(l.op.fares[0].yen)}{cityPack.value?.meta.currency === 'JPY' ? ' with an IC card' : ''}</dd></div>
        <div><dt>Trains on map</dt><dd>{liveLines.value.has(l.id) ? 'Real positions (live data)' : 'Simulated from typical intervals'}</dd></div>
        {alertsByLine.value.get(l.id) && (() => { const a = alertsByLine.value.get(l.id)!; return (
          <div><dt>Service</dt><dd class={`svc s-${a.state}`}>{a.textEn ?? a.textJa}<small> (as of {a.date.slice(11, 16)}{a.textEn ? '' : ', operator\'s Japanese text'})</small></dd></div>
        ); })()}
      </dl>
      <div class="plan-btns">
        <button class="btn primary sm" onClick={() => startRide({ line: l.id, dir: 0 })}>🚆 Ride towards {l.heads[0]}</button>
        <button class="btn ghost sm" onClick={() => startRide({ line: l.id, dir: 1 })}>Towards {l.heads[1]}</button>
      </div>
      <h3>Stations</h3>
      <ol class="strip" style={{ '--c': l.color }}>
        {l.net.stops.map((st, i) => {
          const s = net.station[st.station];
          const transfers = s.lines.filter((x) => x !== l.id);
          return (
            <li key={i}>
              <a href={href('station', s.id)}>
                <span class="strip-code">{st.code ?? ''}</span>
                <span class="strip-name"><b>{s.name}</b><small>{s.nameLocal}</small></span>
                <span class="mini-badges">{transfers.slice(0, 6).map((x) => <i key={x} style={{ background: net.line[x]?.color }} title={net.line[x]?.name} />)}</span>
              </a>
            </li>
          );
        })}
        {l.loop && <li class="strip-loop">↺ back to {net.station[l.net.stops[0].station].name}</li>}
      </ol>
    </Panel>
  );
}
