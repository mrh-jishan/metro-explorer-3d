import { makeProjection } from '../core/projection';
import { cityPack, network } from '../state/city';
import { baseRoute, go, href } from '../state/ui';
import { Panel } from './common';

const WALK_M_PER_MIN = 80;

/** A searched place: where it is and how to get there by rail. */
export function PoiPanel() {
  const net = network.value, pack = cityPack.value;
  const [coord, nameEnc] = baseRoute.value.args;
  if (!net || !pack || !coord) return null;
  const [lat, lon] = coord.split(',').map(Number);
  const name = nameEnc ? decodeURIComponent(nameEnc) : 'Selected place';
  const [x, z] = makeProjection(pack.network.center).toXZ([lat, lon]);
  const b = pack.network.bounds;
  const outside = x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ;
  const rail = net.stations.filter((s) => !s.lines.every((l) => net.line[l]?.mode === 'bus'));
  const near = rail.map((s) => ({ s, d: Math.hypot(s.pos[0] - x, s.pos[1] - z) })).sort((a, c) => a.d - c.d).slice(0, 4);
  return (
    <Panel onClose={() => go('explore')}>
      <div class="info-type k-sight">Place{outside ? ' · outside the 3D map' : ''}</div>
      <h2>{name}</h2>
      <div class="info-jp">{lat.toFixed(4)}°N, {lon.toFixed(4)}°E</div>
      {outside && <p>This place is beyond the area modelled in 3D. Rail directions below use the nearest stations we cover.</p>}
      <h3>Nearest stations</h3>
      <div class="nearby">
        {near.map(({ s, d }) => (
          <a key={s.id} href={href('station', s.id)}>
            <b>{s.name}</b>
            <span class="mini-badges">{s.lines.slice(0, 6).map((l) => <i key={l} style={{ background: net.line[l]?.color }} title={net.line[l]?.name} />)}</span>
            <span>{d > 3000 ? `${(d / 1000).toFixed(1)} km` : `${Math.max(1, Math.round(d / WALK_M_PER_MIN))} min walk`}</span>
          </a>
        ))}
      </div>
      {near[0] && <a class="btn primary ride-journey" href={href('plan', '-', near[0].s.id)}>Plan a route here (to {near[0].s.name})</a>}
      <p class="muted small">Location from OpenStreetMap. Walking times are straight-line estimates.</p>
    </Panel>
  );
}
