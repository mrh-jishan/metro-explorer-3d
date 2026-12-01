import * as THREE from 'three';
import type { CityPack, Destination } from '../../core/types';
import { makeProjection } from '../../core/projection';
import { ARCHETYPES } from '../archetypes';
import { M, waterMaterial } from '../util';

export interface DestinationLayer {
  group: THREE.Group;
  objects: THREE.Object3D[];
  pins: THREE.Mesh[];
  update(t: number, ppu: number): void;
  positionOf(id: string): THREE.Vector3 | null;
  /** With real 3D buildings on, hide archetype models that would duplicate them. */
  setRealBuildings(on: boolean): void;
}

export function buildDestinations(pack: CityPack): DestinationLayer {
  const group = new THREE.Group();
  const proj = makeProjection(pack.network.center);
  const water = waterMaterial(10);
  const objects: THREE.Object3D[] = [];
  const pins: THREE.Mesh[] = [];
  const pos = new Map<string, THREE.Vector3>();
  const pinGeo = new THREE.OctahedronGeometry(1, 0);
  const pinMat = new THREE.MeshLambertMaterial({ color: 0xf6c744, emissive: 0xf6a700, emissiveIntensity: 0.4, flatShading: true });

  const place = (d: Destination) => {
    const [x, z] = proj.toXZ(d.pos);
    const p = new THREE.Vector3(x * M, 0, z * M);
    pos.set(d.id, p);
    if (d.offMap) return;
    const build = ARCHETYPES[d.model.archetype];
    if (!build) { console.warn(`Unknown archetype ${d.model.archetype}`); return; }
    const g = new THREE.Group();
    build(g, water, d.model.params ?? {});
    g.scale.setScalar(d.model.scale ?? 1);
    g.rotation.y = d.model.rotation ?? 0;
    g.position.copy(p);
    g.userData.pick = { kind: 'place', id: d.id };
    g.userData.archetype = d.model.archetype;
    group.add(g);
    objects.push(g);
    if (d.missions?.length) {
      const pin = new THREE.Mesh(pinGeo, pinMat);
      pin.position.set(p.x, d.height * M + 6, p.z);
      pin.userData = { pick: { kind: 'place', id: d.id }, baseY: d.height * M + 6 };
      pin.castShadow = true;
      group.add(pin);
      pins.push(pin);
    }
  };
  pack.destinations.forEach(place);

  return {
    group,
    objects,
    pins,
    positionOf: (id) => pos.get(id) ?? null,
    setRealBuildings(on) {
      for (const o of objects) {
        const keep = ['suspension-bridge', 'scramble-crossing'].includes(o.userData.archetype);
        o.visible = !on || keep;
      }
    },
    update(t, ppu) {
      const k = Math.max(1, 7 / ppu); // pins stay ~7 px tall when zoomed out
      pins.forEach((p, i) => {
        p.scale.set(k, k * 1.5, k);
        p.position.y = p.userData.baseY + k * 1.5 + Math.sin(t * 2 + i) * k * 0.4;
        p.rotation.y = t * 1.2 + i;
      });
    },
  };
}
