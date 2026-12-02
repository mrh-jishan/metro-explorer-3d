import { ShapeUtils, Vector2 } from 'three';

/** Shared footprint extrusion (used inside workers). Units: world units (1 = 10 m). */
export interface Extruded { pos: number[]; nor: number[]; col: number[]; foot: number[] }

const FACADES = [[0.957, 0.957, 0.945], [0.925, 0.933, 0.914], [0.902, 0.914, 0.902], [0.945, 0.929, 0.902]];
const GLASS = [[0.725, 0.816, 0.863], [0.655, 0.753, 0.812], [0.776, 0.843, 0.875]];

export function newExtruded(): Extruded { return { pos: [], nor: [], col: [], foot: [] }; }

/** ring: world units; h: height, base: start height (both world units). */
export function extrudeOne(out: Extruded, ringIn: [number, number][], h: number, base: number, k: number) {
  const ring = ringIn.slice();
  const n = ring.length;
  if (n < 3 || h <= base) return;
  let a2 = 0;
  for (let i = 0, j = n - 1; i < n; j = i++) a2 += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
  if (a2 < 0) ring.reverse();
  const pal = h > 4 && k % 3 ? GLASS : FACADES;
  const c = pal[k % pal.length];
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  const { pos, nor, col } = out;
  for (let i = 0; i < n; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % n];
    minX = Math.min(minX, ax); maxX = Math.max(maxX, ax); minZ = Math.min(minZ, az); maxZ = Math.max(maxZ, az);
    const ex = bx - ax, ez = bz - az, len = Math.hypot(ex, ez) || 1;
    const nx = ez / len, nz = -ex / len;
    pos.push(ax, base, az, bx, base, bz, bx, h, bz, ax, base, az, bx, h, bz, ax, h, az);
    for (let t = 0; t < 6; t++) { nor.push(nx, 0, nz); col.push(c[0] * 0.9, c[1] * 0.9, c[2] * 0.9); }
  }
  const tris = ShapeUtils.triangulateShape(ring.map(([x, z]) => new Vector2(x, z)), []);
  for (const t of tris) for (const i of [t[0], t[2], t[1]]) { pos.push(ring[i][0], h, ring[i][1]); nor.push(0, 1, 0); col.push(c[0], c[1], c[2]); }
  out.foot.push(minX, minZ, maxX, maxZ, h);
}
