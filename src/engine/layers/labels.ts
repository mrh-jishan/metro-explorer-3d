import * as THREE from 'three';
import type { CityPack } from '../../core/types';
import type { Network } from '../../sim/network';
import { makeProjection } from '../../core/projection';
import { M } from '../util';

export type Pick = { kind: 'station' | 'place' | 'line'; id: string } | { kind: 'train'; id: string; line: string; dir: 0 | 1 } | { kind: 'point'; id: string; lat: number; lon: number };

interface Label { el: HTMLButtonElement; pos: THREE.Vector3; priority: number; w: number; pick: Pick; minZoom: number; bus?: boolean }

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

  const v = new THREE.Vector3();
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
        }
      }
    },
    dispose() { labels.forEach((l) => l.el.remove()); },
  };
}
