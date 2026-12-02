import { makeProjection } from '../core/projection';
import { M } from '../engine/util';
import { cityPack, network } from '../state/city';
import { liveMode } from '../state/realtime';
import { boarded, exitAt, rideInfo, rideJourney, rideRequest, rideView, stopRide } from '../state/ride';
import { simSpeed } from '../state/sim';
import { LineBadge } from './common';

const VIEWS = [['cab', 'Cab'], ['chase', 'Chase'], ['aerial', 'Aerial']] as const;
/** Short display name: drops bracketed explanations, e.g. "Daiba Sta. (Odaiba)" → "Daiba Sta." */
const short = (n: string) => n.replace(/\s*[（(].*?[)）]\s*/g, '').trim() || n;
const SPEEDS = [1, 10, 60] as const;

/** Heads-up display while riding a train. */
export function RideHud() {
  const req = rideRequest.value;
  const info = rideInfo.value;
  const net = network.value, pack = cityPack.value;
  if (!req || !net || !pack) return null;
  const l = net.line[req.line];
  const st = (id?: string | null) => (id ? net.station[id] : undefined);
  const j = rideJourney.value;

  if (!info || info.status !== 'riding') {
    return (
      <div class="ride-hud">
        <div class="ride-top">
          <div class="ride-line"><LineBadge line={l} /><div><b>{l.name}</b><small>{info?.status === 'waiting' ? `Waiting at ${short(st(req.boardAt)?.name ?? '')} for the next departure…` : info?.status === 'updating' ? 'Waiting for the next live position update…' : info?.status === 'no-train' ? (l.mode === 'bus' ? 'No live bus on this route right now' : 'No trains running on this line right now') : l.mode === 'bus' ? 'Finding your bus…' : 'Finding your train…'}</small></div></div>
          <button class="btn ghost sm" onClick={() => stopRide()}>Exit</button>
        </div>
      </div>
    );
  }

  const dest = info.info?.dest || l.heads[info.dir];
  const live = !!info.info?.live;
  const delay = info.info?.delaySec ?? 0;
  const next = st(info.next?.station);
  const at = st(info.atStation);
  const kmh = Math.round(info.speedKmh);
  const etaMin = info.next ? Math.max(1, Math.round(info.next.distM / Math.max(250, (l.speedKmh * 1000) / 60 * 0.75))) : 0;

  // Upcoming stops in travel direction.
  const p = l.prof[info.dir];
  const nextIdx = info.next ? p.order.findIndex((i) => l.net.stops[i].station === info.next!.station) : -1;
  const upcoming = nextIdx >= 0 ? [...p.order.slice(nextIdx), ...(l.loop ? p.order.slice(0, nextIdx) : [])].slice(0, 6).map((i) => l.net.stops[i]) : [];

  // What's around: destinations and big stations within 1.5 km, with side.
  const proj = makeProjection(pack.network.center);
  const fx = Math.cos(info.heading), fz = -Math.sin(info.heading);
  const around = [
    ...pack.destinations.filter((d) => !d.offMap).map((d) => { const [x, z] = proj.toXZ(d.pos); return { id: d.id, name: d.name, local: d.nameLocal, x: x * M, z: z * M, kind: 'place' as const }; }),
    ...net.stations.filter((s) => (s.lines.length >= 2 || !s.lines.includes(l.id)) && (l.mode === 'bus' || !s.lines.every((x) => net.line[x]?.mode === 'bus'))).map((s) => ({ id: s.id, name: short(s.name), local: s.nameLocal, x: s.pos[0] * M, z: s.pos[1] * M, kind: 'station' as const })),
  ].map((o) => {
    const dx = o.x - info.x, dz = o.z - info.z;
    const dist = Math.hypot(dx, dz) / M;
    const fwd = dx * fx + dz * fz;
    const right = dx * -fz + dz * fx; // positive = right of travel direction
    return { ...o, dist, side: Math.abs(right) < Math.abs(fwd) * 0.25 ? (fwd > 0 ? 'ahead' : 'behind') : right > 0 ? 'right' : 'left' };
  }).filter((o) => o.dist < (o.kind === 'place' ? 2500 : 1000) && o.side !== 'behind').sort((a, b) => a.dist - b.dist)
    .filter((o, i, arr) => arr.findIndex((x) => x.name === o.name) === i).slice(0, 7);

  return (
    <div class="ride-hud">
      <div class="ride-top">
        <div class="ride-line">
          <LineBadge line={l} />
          <div>
            <b>{l.name}</b>
            <small>for <b>{dest}</b>{info.info?.type && info.info.type !== 'Local' && ` · ${info.info.type}`}</small>
          </div>
        </div>
        <div class="ride-tags">
          {live
            ? <span class="tag-live" title="Real train position from ODPT">● LIVE {info.info?.number && `· ${info.info.number}`} · {delay > 60 ? `+${Math.round(delay / 60)} min` : 'on time'}</span>
            : <span class="tag-sim" title="Position from the simulated timetable">Simulated timetable</span>}
          {info.underground ? <span class="tag-note" title="Track depth and tunnel sections from OpenStreetMap">Underground</span> : <span class="tag-note">Above ground</span>}
        </div>
        <div class="ride-speed"><b>{kmh}</b><small>km/h</small></div>
      </div>

      <div class="ride-left">
      <div class="ride-next">
        {!boarded.value && req.boardAt
          ? <><small>Your {l.mode === 'bus' ? 'bus' : 'train'} is coming to</small><b>{short(st(req.boardAt)?.name ?? '')}</b><span>Watch it arrive, then you're on board</span></>
          : at
            ? <><small>Now at</small><b>{short(at.name)}</b>{at.nameLocal !== at.name && <span>{at.nameLocal}</span>}</>
            : next
              ? <><small>{l.mode === 'bus' ? 'Next stop' : 'Next station'}</small><b>{short(next.name)}</b><span>{next.nameLocal !== next.name ? `${next.nameLocal} · ` : ''}{(info.next!.distM / 1000).toFixed(1)} km · ~{etaMin} min</span></>
              : <><small>End of the line</small><b>{dest}</b></>}
        {exitAt.value && <div class="ride-exit">Getting off at <b>{short(st(exitAt.value)?.name ?? '')}</b>{j && j.legs.length > 1 && ` · leg ${j.index + 1} of ${j.legs.length}`}</div>}
      </div>

      {upcoming.length > 0 && (
        <ol class="ride-stops" style={{ '--c': l.color }}>
          {upcoming.map((s, i) => {
            const station = net.station[s.station];
            const transfers = station.lines.filter((x) => x !== l.id);
            return (
              <li key={i} class={s.station === exitAt.value ? 'exit' : ''}>
                <i />
                <span>{short(station.name)}</span>
                <span class="mini-badges">{transfers.slice(0, 4).map((x) => <em key={x} style={{ background: net.line[x]?.color }} />)}</span>
              </li>
            );
          })}
        </ol>
      )}

      </div>

      {around.length > 0 && (
        <div class="ride-around">
          <h4>Around you</h4>
          {around.map((o) => (
            <div key={o.kind + o.id} class="around-row">
              <span class={`side s-${o.side}`}>{o.side === 'left' ? '◀ left' : o.side === 'right' ? 'right ▶' : '▲ ahead'}</span>
              <span><b>{o.name}</b>{o.local !== o.name && <small>{o.local}</small>}</span>
              <span class="muted">{o.dist < 1000 ? `${Math.round(o.dist / 10) * 10} m` : `${(o.dist / 1000).toFixed(1)} km`}</span>
            </div>
          ))}
        </div>
      )}

      <div class="ride-controls">
        <div class="seg">{VIEWS.map(([v, label]) => <button key={v} class={rideView.value === v ? 'on' : ''} onClick={() => (rideView.value = v)}>{label}</button>)}</div>
        {!liveMode.value && <div class="seg" title="Time-lapse">{SPEEDS.map((s) => <button key={s} class={simSpeed.value === s ? 'on' : ''} onClick={() => (simSpeed.value = s)}>{s}×</button>)}</div>}
        {next && !exitAt.value && <button class="btn ghost sm ride-getoff" onClick={() => (exitAt.value = next.id)}>Get off at {short(next.name)}</button>}
        <button class="btn primary sm" onClick={() => stopRide(info.atStation)}>Exit ride</button>
        <span class="ride-hint">Drag to look around · double-click to reset</span>
      </div>
    </div>
  );
}
