import * as THREE from 'three';
import type { XZ } from '../../core/projection';
import type { CityPack } from '../../core/types';
import type { Network } from '../../sim/network';
import { M, mulberry32 } from '../util';

/**
 * Procedural city fabric for any city pack.
 *
 * 1. Rasterise "no-build" areas (roads, surface rail, water, sea, parks,
 *    destination footprints) into an occupancy grid.
 * 2. Derive urban intensity from station proximity, and skyline height from
 *    major interchanges (stations served by many lines).
 * 3. Place one instanced box per free cell with intensity-based probability.
 */
const CELL = 4; // units (40 m)
const MAX_BUILDINGS = 70_000;

export function buildBuildings(pack: CityPack, net: Network, heights?: import('../heightfield').HeightField): THREE.Group {
  const group = new THREE.Group();
  const b = pack.network.bounds;
  const x0 = b.minX * M, z0 = b.minZ * M;
  const W = Math.ceil(((b.maxX - b.minX) * M) / CELL), H = Math.ceil(((b.maxZ - b.minZ) * M) / CELL);
  const grid = new Uint8Array(W * H); // 0 free, 1 blocked
  const cx = (x: number) => Math.floor((x * M - x0) / CELL), cz = (z: number) => Math.floor((z * M - z0) / CELL);
  const mark = (i: number, j: number) => { if (i >= 0 && j >= 0 && i < W && j < H) grid[j * W + i] = 1; };

  // --- lines with thickness (metres)
  const stroke = (pts: XZ[], widthM: number) => {
    const r = Math.max(0, Math.ceil(widthM / 2 / (CELL / M)));
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, az] = pts[k], [bx, bz] = pts[k + 1];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / ((CELL / M) * 0.5)));
      for (let s = 0; s <= steps; s++) {
        const i = cx(ax + ((bx - ax) * s) / steps), j = cz(az + ((bz - az) * s) / steps);
        for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) mark(i + di, j + dj);
      }
    }
  };
  // --- polygons via scanline (even-odd across all rings → holes stay free)
  const fill = (rings: XZ[][], target: Uint8Array = grid) => {
    let minJ = H, maxJ = 0;
    for (const r of rings) for (const [, z] of r) { const j = cz(z); minJ = Math.min(minJ, j); maxJ = Math.max(maxJ, j); }
    for (let j = Math.max(0, minJ); j <= Math.min(H - 1, maxJ); j++) {
      const zc = ((j + 0.5) * CELL + z0) / M;
      const xs: number[] = [];
      for (const r of rings) {
        for (let a = 0, c = r.length - 1; a < r.length; c = a++) {
          const [xa, za] = r[a], [xc, zc2] = r[c];
          if (za > zc !== zc2 > zc) xs.push(xa + ((zc - za) * (xc - xa)) / (zc2 - za));
        }
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, cx(xs[k])); i <= Math.min(W - 1, cx(xs[k + 1])); i++) target[j * W + i] = 1;
    }
  };

  const t = pack.terrain;
  // Sea minus islands, built in separate masks, then merged.
  const sea = new Uint8Array(W * H), islands = new Uint8Array(W * H);
  for (const r of t.sea ?? []) fill([r], sea);
  for (const r of t.land ?? []) fill([r], islands);
  for (let k = 0; k < grid.length; k++) if (sea[k] && !islands[k]) grid[k] = 1;
  for (const r of t.roads) stroke(r.p, r.c === 'motorway' ? 40 : r.c === 'trunk' ? 34 : 26);
  for (const p of t.water) fill(p);
  for (const p of t.parks) fill(p);
  for (const l of net.lines) if (l.mode !== 'metro' && l.mode !== 'bus') stroke(l.net.path, l.mode === 'highspeed' ? 36 : 28);
  for (const s of net.stations) stroke([s.pos, s.pos], 60);

  // Destination footprints.
  const proj = pack.network.center;
  const kx = 111_320 * Math.cos((proj[0] * Math.PI) / 180);
  for (const d of pack.destinations) {
    if (d.offMap) continue;
    const x = (d.pos[1] - proj[1]) * kx, z = -(d.pos[0] - proj[0]) * 110_574;
    stroke([[x, z], [x, z]], d.radius * 2);
  }
  // Airports: no generated buildings on runways, taxiways or aprons.
  for (const a of pack.airports ?? []) {
    for (const p of a.aprons) fill([p]);
    for (const t of a.terminals) fill([t.pts]);
    for (const r of a.runways) stroke(r.pts, r.w + 120);
    for (const t of a.taxiways) stroke(t.pts, t.w + 30);
  }

  // --- intensity fields on a coarse grid (5×5 cells)
  const CW = Math.ceil(W / 5), CH = Math.ceil(H / 5);
  const urban = new Float32Array(CW * CH), skyline = new Float32Array(CW * CH);
  for (const s of net.stations) {
    const si = cx(s.pos[0]) / 5, sj = cz(s.pos[1]) / 5;
    const weight = 0.6 + Math.min(4, s.lines.length) * 0.25;
    const R = 9; // coarse cells (~1.8 km)
    for (let j = Math.max(0, Math.floor(sj - R)); j < Math.min(CH, sj + R); j++) {
      for (let i = Math.max(0, Math.floor(si - R)); i < Math.min(CW, si + R); i++) {
        const d2 = (i - si) ** 2 + (j - sj) ** 2;
        urban[j * CW + i] += weight * Math.exp(-d2 / (2 * 4.5 ** 2));
        if (s.lines.length >= 3) skyline[j * CW + i] += (s.lines.length - 2) * 4.5 * Math.exp(-d2 / (2 * 1.8 ** 2));
      }
    }
  }

  // --- placement
  const rand = mulberry32(42);
  const items: { x: number; z: number; w: number; d: number; h: number; y: number; glass: boolean }[] = [];
  let free = 0;
  for (let k = 0; k < grid.length; k++) if (!grid[k]) free++;
  const thin = Math.min(1, (MAX_BUILDINGS / Math.max(1, free)) * 1.6);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      if (grid[j * W + i]) continue;
      const u = urban[Math.floor(j / 5) * CW + Math.floor(i / 5)];
      const p = Math.min(0.92, u * 0.55) * thin;
      if (rand() > p) continue;
      const sky = skyline[Math.floor(j / 5) * CW + Math.floor(i / 5)];
      const w = 1.4 + rand() * 1.9, d = 1.4 + rand() * 1.9;
      const tall = rand() < Math.min(0.5, sky / 30);
      const h = 0.9 + rand() * 2.4 * (0.5 + Math.min(1.5, u)) + (tall ? sky * (0.4 + rand() * 0.6) : 0);
      const x = x0 + (i + 0.5) * CELL + (rand() - 0.5) * (CELL - w) * 0.6;
      const z = z0 + (j + 0.5) * CELL + (rand() - 0.5) * (CELL - d) * 0.6;
      items.push({ x, z, w, d, h, y: 0, glass: h > 9 && rand() < 0.7 });
      if (h > 5 && rand() < 0.4) items.push({ x, z, w: w * 0.55, d: d * 0.55, h: 0.5 + rand() * 0.8, y: h, glass: false });
      if (items.length >= MAX_BUILDINGS) break;
    }
    if (items.length >= MAX_BUILDINGS) break;
  }

  const WHITES = [0xf7f7f4, 0xeff2f0, 0xe7ece9, 0xf3f0ea, 0xe9e6df];
  const GLASS = [0xb9d0dc, 0xa7c0cf, 0x93adbe, 0xc6d7df];
  const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), items.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  if (heights) for (const it of items) heights.raise(it.x - it.w / 2, it.z - it.d / 2, it.x + it.w / 2, it.z + it.d / 2, it.y + it.h);
  items.forEach((it, k) => {
    m4.compose(v.set(it.x, it.y, it.z), q, s.set(it.w, it.h, it.d));
    mesh.setMatrixAt(k, m4);
    const pal = it.glass ? GLASS : WHITES;
    mesh.setColorAt(k, c.setHex(pal[Math.floor(rand() * pal.length)]));
  });
  // Receive only: casting from 70k boxes would double the frame cost.
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  group.add(mesh);
  group.userData.count = items.length;
  return group;
}
