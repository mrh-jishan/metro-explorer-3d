import * as THREE from 'three';
import type { XZ } from '../core/projection';

/** Data is in metres; the scene uses 1 unit = 10 m. */
export const M = 0.1;
export const toU = ([x, z]: XZ): XZ => [x * M, z * M];

/** Fast position/heading lookup along a polyline by distance. */
export class PathSampler {
  readonly pts: XZ[];
  readonly cum: Float64Array;
  readonly length: number;
  /** `targetLength`: rescale distances so a smoothed path keeps the original chainage. */
  constructor(pts: XZ[], targetLength?: number) {
    this.pts = pts;
    this.cum = new Float64Array(pts.length);
    for (let i = 1; i < pts.length; i++) this.cum[i] = this.cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const raw = this.cum[pts.length - 1] ?? 0;
    if (targetLength && raw > 0) { const k = targetLength / raw; for (let i = 0; i < this.cum.length; i++) this.cum[i] *= k; }
    this.length = this.cum[pts.length - 1] ?? 0;
  }
  /** Writes [x, z, angle] for distance d into out. */
  at(d: number, out: Float64Array | number[]) {
    const { cum, pts } = this;
    const n = pts.length;
    if (n < 2) { out[0] = pts[0]?.[0] ?? 0; out[1] = pts[0]?.[1] ?? 0; out[2] = 0; return; }
    d = Math.max(0, Math.min(this.length, d));
    let lo = 0, hi = n - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] <= d) lo = mid; else hi = mid;
    }
    const seg = cum[hi] - cum[lo] || 1;
    const t = (d - cum[lo]) / seg;
    const [ax, az] = pts[lo], [bx, bz] = pts[hi];
    out[0] = ax + (bx - ax) * t;
    out[1] = az + (bz - az) * t;
    out[2] = Math.atan2(-(bz - az), bx - ax);
  }
  /** Sub-path between two distances (a may exceed b to walk backwards). */
  slice(a: number, b: number): XZ[] {
    const out: XZ[] = [];
    const tmp = [0, 0, 0];
    const lo = Math.min(a, b), hi = Math.max(a, b);
    this.at(lo, tmp); out.push([tmp[0], tmp[1]]);
    for (let i = 0; i < this.pts.length; i++) if (this.cum[i] > lo && this.cum[i] < hi) out.push(this.pts[i]);
    this.at(hi, tmp); out.push([tmp[0], tmp[1]]);
    return a <= b ? out : out.reverse();
  }
}

export function shapeFromRings(rings: XZ[][]): THREE.Shape | null {
  const [outer, ...holes] = rings;
  if (!outer || outer.length < 3) return null;
  const shape = new THREE.Shape(outer.map(([x, z]) => new THREE.Vector2(x * M, -z * M)));
  for (const h of holes) if (h.length > 2) shape.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x * M, -z * M))));
  return shape;
}

/** Flat polygons (rotated onto the ground plane) merged into one geometry. */
export function flatPolygons(polys: XZ[][][]): THREE.BufferGeometry | null {
  const shapes = polys.map(shapeFromRings).filter((s): s is THREE.Shape => !!s);
  if (!shapes.length) return null;
  const geo = new THREE.ShapeGeometry(shapes, 1);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function mulberry32(seed: number): () => number {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function disposeTree(o: THREE.Object3D) {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    m.geometry?.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose();
  });
}

/** Seigaiha wave texture used for water at any scale. */
export function waterMaterial(tileUnits: number): THREE.MeshLambertMaterial {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#86bcd9';
  ctx.fillRect(0, 0, 128, 128);
  const R = 32;
  for (let row = -1; row <= 8; row++) {
    const y = row * (R / 2);
    const off = row % 2 ? R : 0;
    for (let col = -1; col <= 3; col++) {
      const x = col * R * 2 + off;
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        ctx.arc(x, y, R - k * 8, Math.PI, 0);
        ctx.fillStyle = k % 2 ? '#93c5df' : '#86bcd9';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.4)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1 / tileUnits, 1 / tileUnits);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return new THREE.MeshLambertMaterial({ map: tex });
}

/**
 * Corner cutting (Chaikin): turns a polyline with sharp vertices into a smooth
 * curve. Long straight segments are left straight; corners become arcs.
 * Endpoints are kept; `closed` for loop lines.
 */
export function smoothPath(pts: XZ[], iterations = 3, closed = false): XZ[] {
  let p = pts;
  for (let it = 0; it < iterations; it++) {
    const out: XZ[] = closed ? [] : [p[0]];
    const n = p.length;
    const segs = closed ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const a = p[i], b = p[(i + 1) % n];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      // Cut at most ~25 m from each corner so long straights stay straight.
      const t = Math.min(0.25, 2.5 / Math.max(len, 1e-6));
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [a[0] + (b[0] - a[0]) * (1 - t), a[1] + (b[1] - a[1]) * (1 - t)]);
    }
    if (!closed) out.push(p[n - 1]);
    p = out;
  }
  return p;
}
