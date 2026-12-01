import * as THREE from 'three';
import type { Line, Network } from '../sim/network';
import { M, PathSampler } from './util';

/**
 * Vertical profile of a line (from OSM tunnel/bridge tags) and the ride-mode
 * track furniture: ballast and rails, tunnels with lit stations, viaducts,
 * and surface platforms. Distances are in world units (1 = 10 m).
 */
const TUNNEL_Y = -2.0;   // shallowest tunnel, ~20 m below street level
const TUNNEL_STEP = 1.3; // each subway line one level deeper (crossings never intersect)
const VIADUCT_Y = 1.0;   // ~10 m elevated
const SURFACE_Y = 0.12;
const RAMP = 22;         // ~220 m transition
const STEP = 1.5;
const TRACK_HALF = 0.5;  // the two tracks sit ±0.5 from the centre line
const PLATFORM_LEN = 19; // ~190 m

type Interval = [number, number];

function merge(iv: Interval[]): Interval[] {
  const s = [...iv].sort((a, b) => a[0] - b[0]);
  const out: Interval[] = [];
  for (const [a, b] of s) {
    const last = out[out.length - 1];
    if (last && a <= last[1] + 5) last[1] = Math.max(last[1], b); else out.push([a, b]);
  }
  return out;
}

export class TrackProfile {
  readonly line: Line;
  readonly sampler: PathSampler;
  readonly mapY: number;
  readonly tunnels: Interval[];
  readonly bridges: Interval[];
  private heights: Float32Array;
  /** Lateral offset (units) from the shared-corridor solver, per STEP sample. */
  lateral: Float32Array;
  private readonly depth: number;
  private world = false;
  private group: THREE.Group | null = null;

  constructor(line: Line, sampler: PathSampler, mapY: number, depthLevel = 0) {
    this.line = line;
    this.sampler = sampler;
    this.mapY = mapY;
    this.depth = TUNNEL_Y - depthLevel * TUNNEL_STEP;
    const net = line.net;
    const L = sampler.length;
    this.bridges = merge((net.bridges ?? []).map(([a, b]) => [a * M, b * M] as Interval));
    let tunnels: Interval[];
    if (line.mode === 'metro') {
      // OSM often leaves short tunnel pieces untagged: a subway is underground
      // everywhere except where it is mapped on a bridge/viaduct.
      tunnels = [];
      let cur = 0;
      for (const [a, b] of this.bridges) { if (a - RAMP > cur) tunnels.push([cur, a - RAMP]); cur = b + RAMP; }
      if (cur < L) tunnels.push([cur, L]);
    } else {
      tunnels = (net.tunnels ?? []).map(([a, b]) => [a * M, b * M] as Interval);
    }
    // Close small gaps (< 300 m) between tunnel pieces.
    tunnels = merge(tunnels).reduce<Interval[]>((acc, iv) => {
      const last = acc[acc.length - 1];
      if (last && iv[0] - last[1] < 30) last[1] = iv[1]; else acc.push([iv[0], iv[1]]);
      return acc;
    }, []);
    this.tunnels = tunnels.filter(([a, b]) => b - a > 3);
    const n = Math.ceil(L / STEP) + 1;
    this.lateral = new Float32Array(n);
    this.heights = new Float32Array(n);
    for (let i = 0; i < n; i++) this.heights[i] = this.computeY(i * STEP);
  }

  private computeY(d: number): number {
    // Distance into an interval, for smooth ramps at both ends.
    const ramp = (iv: Interval[]) => {
      let best = 0;
      for (const [a, b] of iv) {
        if (d < a - RAMP || d > b + RAMP) continue;
        const into = Math.min(d - a, b - d);
        best = Math.max(best, Math.min(1, Math.max(0, (into + RAMP) / (2 * RAMP))));
      }
      const t = best;
      return t * t * (3 - 2 * t);
    };
    const tu = ramp(this.tunnels), br = ramp(this.bridges);
    return SURFACE_Y + (this.depth - SURFACE_Y) * tu + (VIADUCT_Y - SURFACE_Y) * br * (1 - tu);
  }

  setWorld(on: boolean) { this.world = on; }
  setVisible(on: boolean) { if (this.group) this.group.visible = on; }

  /** Track height at chainage d (units). In map mode, the flat map layer. */
  yAt(d: number): number {
    if (!this.world) return this.mapY;
    const i = Math.max(0, Math.min(this.heights.length - 1, d / STEP));
    const i0 = Math.floor(i), i1 = Math.min(this.heights.length - 1, i0 + 1);
    return this.heights[i0] + (this.heights[i1] - this.heights[i0]) * (i - i0);
  }

  /** Lateral offset of this line's track in ride mode (shared corridors). */
  latAt(d: number): number {
    if (!this.world) return 0;
    const i = Math.max(0, Math.min(this.lateral.length - 1, Math.round(d / STEP)));
    return this.lateral[i];
  }

  undergroundAt(d: number): boolean {
    return this.tunnels.some(([a, b]) => d > a && d < b);
  }

  // ------------------------------------------------------------ ride meshes

  /**
   * Sweeps a 2D cross-section (u = across, v = up) along the track between
   * d0 and d1, following the vertical profile.
   */
  private sweep(d0: number, d1: number, profile: [number, number][], closed = false, yOff = 0): THREE.BufferGeometry {
    const pos: number[] = [];
    const idx: number[] = [];
    const tmp = [0, 0, 0];
    const steps = Math.max(1, Math.ceil((d1 - d0) / STEP));
    const P = profile.length;
    for (let i = 0; i <= steps; i++) {
      const d = d0 + ((d1 - d0) * i) / steps;
      this.sampler.at(d, tmp);
      const nx = Math.sin(tmp[2]), nz = Math.cos(tmp[2]);
      const si = Math.min(this.heights.length - 1, Math.round(d / STEP));
      const y = this.heights[si] + yOff;
      const lat = this.lateral[si];
      for (const [u, vv] of profile) pos.push(tmp[0] + nx * (u + lat), y + vv, tmp[1] + nz * (u + lat));
      if (i > 0) {
        const segs = closed ? P : P - 1;
        for (let k = 0; k < segs; k++) {
          const a = (i - 1) * P + k, b = (i - 1) * P + ((k + 1) % P), c = i * P + k, e = i * P + ((k + 1) % P);
          idx.push(a, c, b, b, c, e);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  private sign(text: string, local: string, color: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 128;
    const x = c.getContext('2d')!;
    x.fillStyle = '#f7f7f4'; x.fillRect(0, 0, 512, 128);
    x.fillStyle = color; x.fillRect(0, 100, 512, 28);
    x.fillStyle = '#1d2a2f';
    x.textAlign = 'center';
    x.font = '700 46px "Zen Kaku Gothic New", "Hiragino Sans", sans-serif';
    x.fillText(local, 256, 52);
    x.font = '600 28px "Plus Jakarta Sans", sans-serif';
    x.fillText(text, 256, 88);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  buildRideMeshes(net: Network): THREE.Group {
    const g = new THREE.Group();
    this.group = g;
    const L = this.sampler.length;
    const ballast = new THREE.MeshLambertMaterial({ color: 0x8f969a });
    const rail = new THREE.MeshLambertMaterial({ color: 0x4a5056 });
    const concrete = new THREE.MeshLambertMaterial({ color: 0x4f575c, side: THREE.DoubleSide });
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xe8dcbc });
    const deckMat = new THREE.MeshLambertMaterial({ color: 0xc9cfd2 });
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, shadow = false) => {
      const m = new THREE.Mesh(geo, mat);
      m.receiveShadow = true;
      m.castShadow = shadow;
      g.add(m);
      return m;
    };
    // Ballast bed and four rails (two tracks).
    add(this.sweep(0, L, [[-1.05, -0.06], [-0.95, 0], [0.95, 0], [1.05, -0.06]]), ballast);
    for (const t of [-TRACK_HALF, TRACK_HALF]) {
      for (const r of [-0.072, 0.072]) add(this.sweep(0, L, [[t + r - 0.012, 0.025], [t + r + 0.012, 0.025], [t + r + 0.012, 0], [t + r - 0.012, 0]], true), rail);
    }

    // Tunnels: concrete box seen from inside, with a lit strip along the ceiling.
    for (const [a, b] of this.tunnels) {
      const d0 = Math.max(0, a - 2), d1 = Math.min(L, b + 2);
      add(this.sweep(d0, d1, [[-1.25, -0.1], [-1.25, 1.05], [1.25, 1.05], [1.25, -0.1]], true), concrete);
      add(this.sweep(d0, d1, [[-0.018, 1.04], [0.018, 1.04]], false), lightMat);
      // Portals where the tunnel reaches the surface.
      for (const d of [a, b]) {
        if (d <= 1 || d >= L - 1) continue;
        const tmp = [0, 0, 0];
        this.sampler.at(d, tmp);
        const y = this.heights[Math.min(this.heights.length - 1, Math.round(d / STEP))];
        if (y < -0.6) continue;
        const portal = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.6, 3.2), deckMat);
        const pl = this.lateral[Math.min(this.lateral.length - 1, Math.round(d / STEP))];
        portal.position.set(tmp[0] + Math.sin(tmp[2]) * pl, y + 0.9, tmp[1] + Math.cos(tmp[2]) * pl);
        portal.rotation.y = tmp[2];
        g.add(portal);
      }
    }

    // Viaducts: deck slab with pillars.
    for (const [a, b] of this.bridges) {
      add(this.sweep(a, b, [[-1.2, -0.18], [1.2, -0.18], [1.2, -0.02], [-1.2, -0.02]], true), deckMat, true);
      const tmp = [0, 0, 0];
      for (let d = a + 3; d < b - 3; d += 7) {
        this.sampler.at(d, tmp);
        const y = this.heights[Math.round(d / STEP)];
        if (y < 0.4) continue;
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, y, 0.7), deckMat);
        const pl = this.lateral[Math.round(d / STEP)];
        p.position.set(tmp[0] + Math.sin(tmp[2]) * pl, y / 2 - 0.15, tmp[1] + Math.cos(tmp[2]) * pl);
        p.rotation.y = tmp[2];
        p.castShadow = true;
        g.add(p);
      }
    }

    // Stations: lit underground halls or surface platforms with canopies.
    const hall = new THREE.MeshLambertMaterial({ color: 0xe9e6dd, side: THREE.DoubleSide });
    const platformMat = new THREE.MeshLambertMaterial({ color: 0xd8d4c8 });
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0xf6c744 });
    const band = new THREE.MeshBasicMaterial({ color: this.line.color });
    const canopy = new THREE.MeshLambertMaterial({ color: 0xeef1f2 });
    for (const st of this.line.net.stops) {
      const d = st.d * M;
      const station = net.station[st.station];
      if (!station) continue;
      const a = Math.max(0, d - PLATFORM_LEN / 2), b = Math.min(L, d + PLATFORM_LEN / 2);
      const underground = this.undergroundAt(d);
      // Island platform between the tracks.
      add(this.sweep(a, b, [[-0.3, 0], [-0.3, 0.13], [0.3, 0.13], [0.3, 0]], true), platformMat);
      add(this.sweep(a, b, [[-0.3, 0.131], [-0.26, 0.131]]), edgeMat);
      add(this.sweep(a, b, [[0.26, 0.131], [0.3, 0.131]]), edgeMat);
      if (underground) {
        add(this.sweep(a - 1, b + 1, [[-1.6, -0.1], [-1.6, 1.25], [1.6, 1.25], [1.6, -0.1]], true), hall);
        add(this.sweep(a - 1, b + 1, [[-1.59, 0.55], [-1.59, 0.62]]), band);
        add(this.sweep(a - 1, b + 1, [[1.59, 0.62], [1.59, 0.55]]), band);
        for (const off of [-0.5, 0.05, 0.6]) add(this.sweep(a, b, [[off - 0.04, 1.22], [off + 0.04, 1.22]]), lightMat);
      } else if (this.line.mode !== 'bus') {
        add(this.sweep(a, b, [[-0.34, 0.6], [0.34, 0.6], [0.34, 0.63], [-0.34, 0.63]], true), canopy, false);
      }
      // Name signs facing each track.
      const tex = this.sign(station.name, station.nameLocal, this.line.color);
      const tmp = [0, 0, 0];
      this.sampler.at(d, tmp);
      const y = this.heights[Math.round(Math.min(L, d) / STEP)];
      for (const sideSign of [-1, 1]) {
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshBasicMaterial({ map: tex }));
        const nx = Math.sin(tmp[2]), nz = Math.cos(tmp[2]);
        const off = underground ? 1.58 : 0.29;
        const sl = this.lateral[Math.min(this.lateral.length - 1, Math.round(d / STEP))];
        plane.position.set(tmp[0] + nx * (off * sideSign + sl), y + (underground ? 0.75 : 0.45), tmp[1] + nz * (off * sideSign + sl));
        plane.rotation.y = tmp[2] + (sideSign > 0 ? Math.PI : 0);
        g.add(plane);
      }
    }
    return g;
  }
}

export const RIDE_CONST = { TUNNEL_Y, TRACK_HALF };

/**
 * Lines that run along the same corridor (shared tracks such as Fukutoshin /
 * Yūrakuchō, or parallel JR lines) would be drawn on top of each other. Each
 * later line is shifted sideways by one track-pair width where it runs within
 * ~12 m of an earlier line for more than ~150 m. Offsets ease in and out.
 */
export function solveCorridors(tracks: TrackProfile[]) {
  const CELL = 2;
  const WIDTH = 2.4; // one double-track corridor (~24 m)
  const grid = new Map<string, { line: number; ang: number }[]>();
  const tmp = [0, 0, 0];
  const key = (x: number, z: number) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
  tracks.forEach((tr, li) => {
    const n = tr.lateral.length;
    const slots = new Int8Array(n);
    for (let k = 0; k < n; k++) {
      tr.sampler.at(k * STEP, tmp);
      const x = tmp[0], z = tmp[1], a = tmp[2];
      const near = new Set<number>();
      const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        for (const p of grid.get(`${gx + dx},${gz + dz}`) ?? []) {
          // Parallel (or anti-parallel) only: ignore crossings.
          if (Math.abs(Math.sin(p.ang - a)) < 0.35) near.add(p.line);
        }
      }
      slots[k] = near.size;
    }
    // Ignore short contacts (crossings, junctions): need a run of ≥ 10 samples.
    for (let k = 0; k < n;) {
      let j = k;
      while (j < n && slots[j] === slots[k]) j++;
      if (slots[k] > 0 && j - k < 10) for (let m = k; m < j; m++) slots[m] = k > 0 ? slots[k - 1] : 0;
      k = j;
    }
    // Smooth (±15 samples ≈ ±220 m) so trains glide across.
    const raw = Float32Array.from(slots, (v) => v * WIDTH);
    const R = 15;
    for (let k = 0; k < n; k++) {
      let sum = 0, c = 0;
      for (let m = Math.max(0, k - R); m <= Math.min(n - 1, k + R); m++) { sum += raw[m]; c++; }
      tr.lateral[k] = sum / c;
    }
    // Register this line for the lines after it.
    for (let k = 0; k < n; k += 1) {
      tr.sampler.at(k * STEP, tmp);
      const kk = key(tmp[0], tmp[1]);
      (grid.get(kk) ?? grid.set(kk, []).get(kk)!).push({ line: li, ang: tmp[2] });
    }
  });
}
