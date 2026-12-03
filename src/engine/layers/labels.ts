import * as THREE from 'three';
import type { CityPack } from '../../core/types';
import type { Network } from '../../sim/network';
import { makeProjection } from '../../core/projection';
import { M } from '../util';

export type Pick = { kind: 'station' | 'place' | 'line'; id: string } | { kind: 'train'; id: string; line: string; dir: 0 | 1 } | { kind: 'point'; id: string; lat: number; lon: number };

interface Label { el: HTMLButtonElement; pos: THREE.Vector3; priority: number; w: number; pick: Pick; minZoom: number; bus?: boolean; toward?: THREE.Vector3 }

/**
 * DOM labels for stations and destinations, placed greedily by priority with
 * screen-space collision avoidance so busy areas never turn into a pile-up.
 */
export function buildLabels(layer: HTMLElement, pack: CityPack, net: Network, onPick: (p: Pick) => void) {
  const proj = makeProjection(pack.network.center);
  const labels: Label[] = [];
  const make = (cls: string, html: string, pos: THREE.Vector3, priority: number, pick: Pick, minZoom: number, chars: number) => {
    const el = document.createElement('button');
    el.className = `map-label ${cls}`;
    el.innerHTML = `<span class="ml-inner">${html}</span>`;
    el.style.display = 'none';
    el.addEventListener('click', () => onPick(pick));
    layer.appendChild(el);
    labels.push({ el, pos, priority, w: chars * 6.6 + 30, pick, minZoom });
  };
  // Airports beyond the map: a marker on the map's edge pointing toward them, with the distance.
  const b = pack.network.bounds, cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
  const R = 6371, rad = Math.PI / 180;
  const km = (a: [number, number], c: [number, number]) => 2 * R * Math.asin(Math.sqrt(Math.sin((c[0] - a[0]) * rad / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(c[0] * rad) * Math.sin((c[1] - a[1]) * rad / 2) ** 2));
  for (const d of pack.destinations) {
    if (!d.offMap || d.kind !== 'airport') continue;
    const [ax, az] = proj.toXZ(d.pos);
    const dx = ax - cx, dz = az - cz;
    // Where the ray from the map centre leaves the bounds (inset 6%).
    const hx = (b.maxX - b.minX) * 0.36, hz = (b.maxZ - b.minZ) * 0.36;
    const t = Math.min(dx ? hx / Math.abs(dx) : Infinity, dz ? hz / Math.abs(dz) : Infinity);
    const ex = cx + dx * t, ez = cz + dz * t;
    const dist = Math.round(km(pack.home.center, d.pos));
    make('t-dest k-airport t-edge', `<span class="ml-plane">✈</span><span class="ml-name">${d.name}</span><span class="ml-jp">${dist} km</span><span class="ml-arrow">➜</span>`,
      new THREE.Vector3(ex * M, 3, ez * M), 58, { kind: 'place', id: d.id }, 0, d.name.length + 10);
    labels[labels.length - 1].toward = new THREE.Vector3((ex + dx * 0.05) * M, 3, (ez + dz * 0.05) * M);
  }
  for (const d of pack.destinations) {
    if (d.offMap) continue;
    const [x, z] = proj.toXZ(d.pos);
    const missions = d.missions?.length ? ' has-mission' : '';
    make(`t-dest k-${d.kind}${missions}`, `<span class="ml-dot"></span><span class="ml-name">${d.name}</span><span class="ml-jp">${d.nameLocal}</span>`,
      new THREE.Vector3(x * M, d.height * M + 3, z * M), 55 + (d.missions?.length ?? 0) * 2, { kind: 'place', id: d.id }, 0, d.name.length);
  }
  for (const s of net.stations) {
    const isBus = s.lines.every((l) => net.line[l]?.mode === 'bus');
    if (isBus) {
      make('t-bus', `<span class="ml-bus">B</span><span class="ml-name">${s.name}</span>`, new THREE.Vector3(s.pos[0] * M, 1, s.pos[1] * M), 1, { kind: 'station', id: s.id }, 10, s.name.length);
      labels[labels.length - 1].bus = true;
      continue;
    }
    const dots = s.lines.slice(0, 5).map((l) => `<i style="background:${net.line[l]?.color ?? '#999'}"></i>`).join('');
    const n = s.lines.length;
    make(`t-station${pack.stationGuides[s.id]?.missions?.length ? ' has-mission' : ''}`, `<span class="ml-lines">${dots}</span><span class="ml-name">${s.name}</span>${s.nameLocal !== s.name ? `<span class="ml-jp">${s.nameLocal}</span>` : ''}`,
      new THREE.Vector3(s.pos[0] * M, 1.5, s.pos[1] * M), n * 10 + (pack.stationGuides[s.id] ? 25 : 0), { kind: 'station', id: s.id }, n >= 4 ? 0 : n >= 2 ? 1.6 : 3.2, s.name.length);
  }
  labels.sort((a, b) => b.priority - a.priority);

  const v = new THREE.Vector3(), v2 = new THREE.Vector3();
  const placed: [number, number, number, number][] = [];
  let selected: string | null = null;
  let hover: string | null = null;
  let busesOn = true;
  return {
    setSelected(id: string | null) { selected = id; },
    setHover(id: string | null) { hover = id; },
    setVisible(on: boolean) { layer.style.visibility = on ? '' : 'hidden'; },
    setBuses(on: boolean) { busesOn = on; },
    update(camera: THREE.Camera, w: number, h: number, zoom: number, maxDist = Infinity) {
      placed.length = 0;
      let count = 0;
      for (const lb of labels) {
        const isSel = lb.pick.id === selected;
        if ((lb.bus && !busesOn && !isSel) || (maxDist < Infinity && lb.pos.distanceTo(camera.position) > maxDist)) { lb.el.style.display = 'none'; continue; }
        v.copy(lb.pos).project(camera);
        if (v.z > 1) { lb.el.style.display = 'none'; continue; } // behind a perspective camera
        const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
        let show = isSel || (zoom >= lb.minZoom && x > -50 && x < w + 50 && y > 40 && y < h + 20 && count < 70);
        if (show && !isSel) {
          const r: [number, number, number, number] = [x - lb.w / 2, y - 26, x + lb.w / 2, y];
          if (placed.some((p) => r[0] < p[2] && r[2] > p[0] && r[1] < p[3] && r[3] > p[1])) show = false;
          else placed.push(r);
        }
        lb.el.style.display = show ? '' : 'none';
        if (show) {
          count++;
          lb.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
          lb.el.classList.toggle('selected', isSel);
          lb.el.classList.toggle('hover', lb.pick.id === hover);
          lb.el.style.zIndex = isSel ? '3' : '';
          if (lb.toward) {
            // Point the arrow at the airport, whatever the camera's angle.
            const q = v2.copy(lb.toward).project(camera);
            const qx = (q.x * 0.5 + 0.5) * w, qy = (-q.y * 0.5 + 0.5) * h;
            lb.el.style.setProperty('--arrow', `${Math.atan2(qy - y, qx - x).toFixed(3)}rad`);
          }
        }
      }
    },
    dispose() { labels.forEach((l) => l.el.remove()); },
  };
}
