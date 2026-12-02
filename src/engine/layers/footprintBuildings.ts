import * as THREE from 'three';
import type { HeightField } from '../heightfield';

/**
 * Real building footprints for cities without PLATEAU, streamed at runtime as
 * z14 tiles from our server (/api/buildings/<source>/<x>/<y>), which fetches
 * NYC Open Data or OpenStreetMap on demand and caches the trimmed result.
 * Only the tiles around the camera are loaded; far ones are dropped.
 */
const Z = 14;
const RADIUS = 1; // 3×3 tiles around the focus (~5 to 7 km across)
const MAX_JOBS = 2;

interface Tile { mesh: THREE.Mesh | null; loading: boolean; x: number; y: number }

export class FootprintBuildings {
  readonly root = new THREE.Group();
  heights: HeightField | null = null;
  private tiles = new Map<string, Tile>();
  private worker = new Worker(new URL('./tileWorker.ts', import.meta.url), { type: 'module' });
  private jobs = new Map<number, string>();
  private jobId = 0;
  private failures = 0;
  private material = new THREE.MeshLambertMaterial({ vertexColors: true });

  constructor(private readonly source: 'nyc' | 'osm', private readonly center: [number, number], private readonly estimate = 10) {
    this.root.visible = false;
    this.worker.onmessage = (ev: MessageEvent<{ id: number; ok: boolean; pos: Float32Array; nor: Float32Array; col: Float32Array; foot: number[] }>) => {
      const key = this.jobs.get(ev.data.id);
      this.jobs.delete(ev.data.id);
      const t = key ? this.tiles.get(key) : undefined;
      if (!t) return;
      t.loading = false;
      if (!ev.data.ok) { this.failures++; this.tiles.delete(key!); return; }
      this.failures = 0;
      if (!ev.data.pos.length) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(ev.data.pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(ev.data.nor, 3));
      g.setAttribute('color', new THREE.BufferAttribute(ev.data.col, 3));
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, this.material);
      m.receiveShadow = true;
      t.mesh = m;
      this.root.add(m);
      const f = ev.data.foot;
      if (this.heights) for (let k = 0; k < f.length; k += 5) this.heights.raise(f[k], f[k + 1], f[k + 2], f[k + 3], f[k + 4]);
    };
  }

  private tileOf(wx: number, wz: number): [number, number] {
    const kx = 111_320 * Math.cos((this.center[0] * Math.PI) / 180);
    const lon = this.center[1] + wx / 0.1 / kx, lat = this.center[0] - wz / 0.1 / 110_574;
    const n = 2 ** Z, r = (lat * Math.PI) / 180;
    return [Math.floor(((lon + 180) / 360) * n), Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n)];
  }

  update(_camera: THREE.Camera, _renderer: THREE.WebGLRenderer, focus: THREE.Vector3, active: boolean) {
    this.root.visible = active;
    if (!active || this.failures > 6) return; // server unreachable: keep the generated city
    const [cx, cy] = this.tileOf(focus.x, focus.z);
    const want: [number, number][] = [];
    for (let dx = -RADIUS; dx <= RADIUS; dx++) for (let dy = -RADIUS; dy <= RADIUS; dy++) want.push([cx + dx, cy + dy]);
    want.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
    for (const [x, y] of want) {
      if (this.jobs.size >= MAX_JOBS) break;
      const k = `${x}_${y}`;
      if (this.tiles.has(k)) continue;
      this.tiles.set(k, { mesh: null, loading: true, x, y });
      const id = ++this.jobId;
      this.jobs.set(id, k);
      const url = new URL(`${import.meta.env.BASE_URL}api/buildings/${this.source}/${x}/${y}`, location.href).href;
      this.worker.postMessage({ id, url, x, y, z: Z, center: this.center, est: this.estimate });
    }
    for (const [k, t] of this.tiles) {
      if (t.loading || Math.max(Math.abs(t.x - cx), Math.abs(t.y - cy)) <= RADIUS + 1) continue;
      if (t.mesh) { this.root.remove(t.mesh); t.mesh.geometry.dispose(); }
      this.tiles.delete(k);
    }
  }

  /** The tile under the focus has loaded (used to swap out generated buildings). */
  readyAt(focus: THREE.Vector3): boolean {
    const [x, y] = this.tileOf(focus.x, focus.z);
    return !!this.tiles.get(`${x}_${y}`)?.mesh;
  }

  dispose() {
    this.worker.terminate();
    for (const t of this.tiles.values()) t.mesh?.geometry.dispose();
    this.material.dispose();
  }
}
