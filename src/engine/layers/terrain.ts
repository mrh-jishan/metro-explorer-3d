import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import type { RoadClass, TerrainData } from '../../core/types';
import { M, PathSampler, flatPolygons, waterMaterial } from '../util';
import type { XZ } from '../../core/projection';

export const GROUND = 0xd9e6dc;

const ROAD_STYLE: Record<RoadClass, { color: number; worldW: number; minPx: number; maxPx: number; y: number }> = {
  motorway: { color: 0xa9b3b8, worldW: 2.6, minPx: 1.2, maxPx: 9, y: 0.112 },
  trunk: { color: 0xc3cacd, worldW: 2.2, minPx: 0.9, maxPx: 7, y: 0.108 },
  primary: { color: 0xd3d9db, worldW: 1.6, minPx: 0.6, maxPx: 5, y: 0.104 },
};

export interface TerrainLayer {
  group: THREE.Group;
  roadMats: { mat: LineMaterial; cls: RoadClass }[];
  update(ppu: number, res: THREE.Vector2): void;
  setWorldScale(on: boolean): void;
}

export function buildTerrain(t: TerrainData): TerrainLayer {
  const group = new THREE.Group();
  const water = waterMaterial(40);

  // Flat layers are centimetres apart; explicit depth priority stops them
  // flickering through each other at grazing angles (ride mode).
  let layer = 0;
  const add = (geo: THREE.BufferGeometry | null, mat: THREE.Material, y: number) => {
    layer++;
    Object.assign(mat, { polygonOffset: true, polygonOffsetFactor: -layer, polygonOffsetUnits: -layer * 2 });
    if (!geo) return;
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y;
    m.receiveShadow = true;
    group.add(m);
  };
  add(flatPolygons((t.sea ?? []).map((r) => [r])), water, 0.03);
  add(flatPolygons((t.land ?? []).map((r) => [r])), new THREE.MeshBasicMaterial({ color: GROUND }), 0.05);
  add(flatPolygons(t.parks), new THREE.MeshLambertMaterial({ color: 0xaed3a2 }), 0.07);
  add(flatPolygons(t.water), water.clone(), 0.09);

  const roadMats: TerrainLayer['roadMats'] = [];
  for (const cls of ['primary', 'trunk', 'motorway'] as RoadClass[]) {
    const segs: number[] = [];
    const st = ROAD_STYLE[cls];
    for (const r of t.roads) {
      if (r.c !== cls) continue;
      for (let i = 0; i < r.p.length - 1; i++) segs.push(r.p[i][0] * M, st.y, r.p[i][1] * M, r.p[i + 1][0] * M, st.y, r.p[i + 1][1] * M);
    }
    if (!segs.length) continue;
    const geo = new LineSegmentsGeometry();
    geo.setPositions(segs);
    const mat = new LineMaterial({ color: st.color, linewidth: 2, worldUnits: false });
    const lines = new LineSegments2(geo, mat);
    lines.renderOrder = 1;
    group.add(lines);
    roadMats.push({ mat, cls });
  }

  let world = false;
  let rideRoads: THREE.Group | null = null;
  const lineObjs = group.children.filter((c) => c instanceof LineSegments2);
  return {
    group,
    roadMats,
    setWorldScale(on) {
      world = on;
      // Ride mode swaps screen-space lines for real carriageways with markings.
      if (on && !rideRoads) { rideRoads = buildRideRoads(t); group.add(rideRoads); }
      if (rideRoads) rideRoads.visible = on;
      for (const o of lineObjs) o.visible = !on;
    },
    update(ppu, res) {
      for (const { mat, cls } of roadMats) {
        const st = ROAD_STYLE[cls];
        mat.linewidth = world ? st.worldW : Math.min(st.maxPx, Math.max(st.minPx, st.worldW * ppu));
        mat.resolution.copy(res);
      }
    },
  };
}

// ---------------------------------------------------------------- ride-mode roads

const HALF: Record<RoadClass, number> = { motorway: 1.3, trunk: 1.1, primary: 0.8 };
const SURFACE_Y: Record<RoadClass, number> = { motorway: 0.135, trunk: 0.125, primary: 0.115 };

/** Quad strip following a polyline at a lateral offset band [u0, u1]. */
function strip(pos: number[], idx: number[], pts: XZ[], u0: number, u1: number, y: number) {
  const base = pos.length / 3;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [x, z] = pts[i];
    const [px, pz] = pts[Math.max(0, i - 1)], [nx, nz] = pts[Math.min(n - 1, i + 1)];
    let tx = nx - px, tz = nz - pz;
    const len = Math.hypot(tx, tz) || 1;
    tx /= len; tz /= len;
    // Normal (left of travel along the polyline), as in PathSampler.
    const ox = -tz, oz = tx;
    pos.push(x + ox * u0, y, z + oz * u0, x + ox * u1, y, z + oz * u1);
    // Counter-clockwise seen from above, so the strip faces up (not culled).
    if (i > 0) { const a = base + (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
}

function geo(pos: number[], idx: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function buildRideRoads(t: TerrainData): THREE.Group {
  const g = new THREE.Group();
  const asphalt = { pos: [] as number[], idx: [] as number[] };
  const solid = { pos: [] as number[], idx: [] as number[] };
  const dashes = { pos: [] as number[], idx: [] as number[] };
  const median = { pos: [] as number[], idx: [] as number[] };
  const tmp = [0, 0, 0];
  for (const r of t.roads) {
    const pts = r.p.map(([x, z]) => [x * M, z * M] as XZ);
    if (pts.length < 2) continue;
    const h = HALF[r.c], y = SURFACE_Y[r.c];
    strip(asphalt.pos, asphalt.idx, pts, -h, h, y);
    strip(solid.pos, solid.idx, pts, -h + 0.04, -h + 0.07, y + 0.004);
    strip(solid.pos, solid.idx, pts, h - 0.07, h - 0.04, y + 0.004);
    if (r.c === 'motorway') strip(median.pos, median.idx, pts, -0.06, 0.06, y + 0.01);
    // Dashed lane/centre markings, sampled along the road.
    const sampler = new PathSampler(pts);
    const lanes = r.c === 'primary' ? [0] : r.c === 'trunk' ? [-0.55, 0, 0.55] : [-0.68, 0.68];
    for (let d = 0; d < sampler.length - 0.6; d += 1.2) {
      sampler.at(d, tmp);
      const ax = tmp[0], az = tmp[1];
      sampler.at(d + 0.6, tmp);
      const bx = tmp[0], bz = tmp[1];
      for (const u of lanes) {
        if (r.c === 'trunk' && u === 0) { strip(solid.pos, solid.idx, [[ax, az], [bx, bz]], -0.025, 0.025, y + 0.004); continue; }
        strip(dashes.pos, dashes.idx, [[ax, az], [bx, bz]], u - 0.02, u + 0.02, y + 0.004);
      }
    }
  }
  const mesh = (d: { pos: number[]; idx: number[] }, mat: THREE.Material) => {
    if (!d.idx.length) return;
    const m = new THREE.Mesh(geo(d.pos, d.idx), mat);
    m.receiveShadow = true;
    g.add(m);
  };
  mesh(asphalt, new THREE.MeshLambertMaterial({ color: 0x5c6267, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 }));
  const paint = new THREE.MeshBasicMaterial({ color: 0xf2f2ee, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -14 });
  mesh(solid, paint);
  mesh(dashes, paint);
  mesh(median, new THREE.MeshLambertMaterial({ color: 0xbfc5c8 }));
  return g;
}
