import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Line, Network } from '../sim/network';
import { M, PathSampler } from './util';

/**
 * Vertical profile of a line (from OSM tunnel/bridge tags) and the ride-mode
 * track furniture: ballast and rails, tunnels with lit stations, viaducts,
 * and surface platforms. Distances are in world units (1 = 10 m).
 */
const TUNNEL_Y = -2.0;   // shallowest tunnel, ~20 m below street level
const TUNNEL_STEP = 0.85; // one level per depth colour (~8.5 m; trains are ~4.3 m tall)
const VIADUCT_Y = 1.0;   // ~10 m elevated
const SURFACE_Y = 0.22; // on a low embankment, clear of road surfaces at grade crossings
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
  bridges: Interval[];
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
    // Four main levels, plus a per-line sub-level so no two lines share a depth (no coplanar halls = no flicker).
    this.depth = TUNNEL_Y - depthLevel * TUNNEL_STEP;
    const net = line.net;
    const L = sampler.length;
    this.bridges = merge((net.bridges ?? []).map(([a, b]) => [a * M, b * M] as Interval));
    let tunnels: Interval[];
    if (line.mode === 'metro' && !line.osmTunnels) {
      // OSM often leaves short tunnel pieces untagged: a subway is underground
      // everywhere except where it is mapped on a bridge/viaduct.
      tunnels = [];
      let cur = 0;
      for (const [a, b] of this.bridges) { if (a - RAMP > cur) tunnels.push([cur, a - RAMP]); cur = b + RAMP; }
      if (cur < L) tunnels.push([cur, L]);
    } else {
      tunnels = (net.tunnels ?? []).map(([a, b]) => [a * M, b * M] as Interval);
    }
    if (line.mode === 'metro') {
      // Close small gaps (< 300 m) between tunnel pieces.
      tunnels = merge(tunnels).reduce<Interval[]>((acc, iv) => {
        const last = acc[acc.length - 1];
        if (last && iv[0] - last[1] < 30) last[1] = iv[1]; else acc.push([iv[0], iv[1]]);
        return acc;
      }, []);
      this.tunnels = tunnels.filter(([a, b]) => b - a > 3);
    } else {
      // Surface lines: ignore short covered stretches (< 250 m); keep real tunnels.
      this.tunnels = merge(tunnels).filter(([a, b]) => b - a > 25);
    }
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

  /** Interpolated height / lateral offset at chainage d (ride geometry, independent of map mode). */
  private hI(d: number) { const n = this.heights.length, i = Math.max(0, Math.min(n - 1, d / STEP)), i0 = Math.floor(i), i1 = Math.min(n - 1, i0 + 1); return this.heights[i0] + (this.heights[i1] - this.heights[i0]) * (i - i0); }
  private lI(d: number) { const n = this.lateral.length, i = Math.max(0, Math.min(n - 1, d / STEP)), i0 = Math.floor(i), i1 = Math.min(n - 1, i0 + 1); return this.lateral[i0] + (this.lateral[i1] - this.lateral[i0]) * (i - i0); }

  heightAtIndex(k: number) { return this.heights[Math.max(0, Math.min(this.heights.length - 1, k))]; }

  /** Raise the track around sample k (flyover over a crossing line), with ramps. */
  /** Raise (dir 1) or lower (dir -1) the track over samples k0..k1, with ramps either side. */
  addFlyover(k0: number, k1: number, lift: number, dir: 1 | -1) {
    const RAMP_N = 18; // ~270 m ramps
    const n = this.heights.length;
    for (let m = Math.max(0, k0 - RAMP_N); m <= Math.min(n - 1, k1 + RAMP_N); m++) {
      const dist = m < k0 ? k0 - m : m > k1 ? m - k1 : 0;
      const t = Math.max(0, 1 - dist / RAMP_N);
      this.heights[m] += dir * lift * t * t * (3 - 2 * t);
    }
    if (dir > 0) this.bridges.push([Math.max(0, k0 * STEP), Math.min(this.sampler.length, k1 * STEP)]);
  }

  /** Lateral offset of this line's track in ride mode (shared corridors). */
  latAt(d: number): number {
    if (!this.world) return 0;
    // Interpolated: nearest-sample lookup stepped ~8 m sideways mid lane change,
    // so trains hopped sideways and neighbouring cars could clip.
    const n = this.lateral.length;
    const i = Math.max(0, Math.min(n - 1, d / STEP));
    const i0 = Math.floor(i), i1 = Math.min(n - 1, i0 + 1);
    return this.lateral[i0] + (this.lateral[i1] - this.lateral[i0]) * (i - i0);
  }

  undergroundAt(d: number): boolean {
    return this.tunnels.some(([a, b]) => d > a && d < b);
  }

  // ------------------------------------------------------------ ride meshes

  /**
   * Sweeps a 2D cross-section (u = across, v = up) along the track between
   * d0 and d1, following the vertical profile.
   */
  private sweep(d0: number, d1: number, profile: [number, number][], closed = false, yOff = 0, vTile = 0): THREE.BufferGeometry {
    const pos: number[] = [];
    const uv: number[] = [];
    const uMin = Math.min(...profile.map((p) => p[0])), uSpan = Math.max(...profile.map((p) => p[0])) - uMin || 1;
    const idx: number[] = [];
    const tmp = [0, 0, 0];
    // Sample at the track's own bends plus every ≤ 6 units (60 m) on straights:
    // smooth curves at a fraction of the triangles of fixed fine steps.
    const Ltot = this.sampler.length;
    d0 = Math.max(0, Math.min(Ltot, d0)); d1 = Math.max(0, Math.min(Ltot, d1));
    if (d1 - d0 < 1e-3) d1 = Math.min(Ltot, d0 + 1e-3);
    const ds: number[] = [d0];
    const cum = this.sampler.cum;
    let last = d0;
    for (let k = 0; k < cum.length; k++) {
      const c = cum[k];
      if (c <= d0 || c >= d1) continue;
      while (c - last > 6) { last += 6; ds.push(last); }
      ds.push(c); last = c;
    }
    while (d1 - last > 6) { last += 6; ds.push(last); }
    // Also every sample where the lane offset or height is changing (lane changes,
    // ramps), so the mesh follows exactly the curve the trains use.
    const n = this.heights.length;
    for (let k = Math.max(0, Math.ceil(d0 / STEP)); k <= Math.min(n - 2, Math.floor(d1 / STEP)); k++) {
      const bend = (a: ArrayLike<number>) => Math.abs((a[Math.min(n - 1, k + 1)] - a[k]) - (a[k] - a[Math.max(0, k - 1)])) > 1e-4;
      if (bend(this.lateral) || bend(this.heights)) ds.push(k * STEP);
    }
    ds.push(d1);
    ds.sort((p, q) => p - q);
    for (let i = ds.length - 1; i > 0; i--) if (ds[i] - ds[i - 1] < 1e-3) ds.splice(i, 1);
    const steps = ds.length - 1;
    const P = profile.length;
    for (let i = 0; i <= steps; i++) {
      const d = ds[i];
      this.sampler.at(d, tmp);
      const nx = Math.sin(tmp[2]), nz = Math.cos(tmp[2]);
      const y = this.hI(d) + yOff;
      const lat = this.lI(d);
      for (const [u, vv] of profile) {
        pos.push(tmp[0] + nx * (u + lat), y + vv, tmp[1] + nz * (u + lat));
        if (vTile) uv.push((u - uMin) / uSpan, d / vTile);
      }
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
    if (vTile) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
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

  /** Catenary masts with cross-arms every ~50 m, outside the tunnels. */
  private addMasts(g: THREE.Group, L: number) {
    const spots: number[] = [];
    for (let d = 2; d < L - 2; d += 5) if (!this.undergroundAt(d)) spots.push(d);
    if (!spots.length) return;
    const pole = new THREE.BoxGeometry(0.035, 0.75, 0.035).translate(0, 0.375, 0);
    const arm = new THREE.BoxGeometry(0.025, 0.03, 2.2).translate(0, 0.66, 0);
    const mat = new THREE.MeshLambertMaterial({ color: 0x8d969b });
    const poles = new THREE.InstancedMesh(pole, mat, spots.length * 2);
    const arms = new THREE.InstancedMesh(arm, mat, spots.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    const tmp = [0, 0, 0];
    spots.forEach((d, i) => {
      this.sampler.at(d, tmp);
      const y = this.hI(d), lat = this.lI(d);
      const nx = Math.sin(tmp[2]), nz = Math.cos(tmp[2]);
      q.setFromAxisAngle(up, tmp[2]);
      for (const [k, side] of [[0, -1.1], [1, 1.1]] as const) {
        m4.compose(v.set(tmp[0] + nx * (side + lat), y, tmp[1] + nz * (side + lat)), q, one);
        poles.setMatrixAt(i * 2 + k, m4);
      }
      m4.compose(v.set(tmp[0] + nx * lat, y, tmp[1] + nz * lat), q, one);
      arms.setMatrixAt(i, m4);
    });
    poles.castShadow = arms.castShadow = false;
    g.add(poles, arms);
  }

  /** Track frame at chainage d: position, height, heading, normal and corridor offset. */
  private frame(d: number) {
    const tmp = [0, 0, 0];
    const dd = Math.max(0, Math.min(this.sampler.length, d));
    this.sampler.at(dd, tmp);
    return { x: tmp[0], z: tmp[1], ang: tmp[2], nx: Math.sin(tmp[2]), nz: Math.cos(tmp[2]), y: this.hI(dd), lat: this.lI(dd) };
  }

  private addCrowds(g: THREE.Group, people: Person[], furniture: Furniture[]) {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
    if (people.length) {
      // People ~1.6–1.8 m: torso + legs as one tapered cylinder, head as a sphere.
      const bodyGeo = new THREE.CylinderGeometry(0.016, 0.021, 0.14, 6).translate(0, 0.07, 0);
      const headGeo = new THREE.SphereGeometry(0.014, 6, 4).translate(0, 0.157, 0);
      const bodies = new THREE.InstancedMesh(bodyGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), people.length);
      const heads = new THREE.InstancedMesh(headGeo, new THREE.MeshLambertMaterial({ color: 0x3a2e28 }), people.length);
      people.forEach((p, i) => {
        m4.compose(v.set(p.x, p.y, p.z), q.identity(), sc.set(1, p.h, 1));
        bodies.setMatrixAt(i, m4);
        heads.setMatrixAt(i, m4);
        bodies.setColorAt(i, c.setHex(p.c));
      });
      bodies.castShadow = false;
      g.add(bodies, heads);
      this.crowd = { people, bodies, heads };
    }
    if (furniture.length) {
      const pillarGeo = new THREE.BoxGeometry(0.05, 1, 0.05).translate(0, 0.5, 0);
      const benchGeo = new THREE.BoxGeometry(0.16, 0.035, 0.05).translate(0.12, 0.035, 0);
      const pillars = furniture.filter((f) => f.kind === 'pillar'), benches = furniture.filter((f) => f.kind === 'bench');
      const pm = new THREE.InstancedMesh(pillarGeo, new THREE.MeshLambertMaterial({ color: 0xcfd2cf }), Math.max(1, pillars.length));
      const bm = new THREE.InstancedMesh(benchGeo, new THREE.MeshLambertMaterial({ color: 0x7a8a96 }), Math.max(1, benches.length));
      pillars.forEach((f, i) => { q.setFromAxisAngle(up, f.ang); m4.compose(v.set(f.x, f.y, f.z), q, sc.set(1, f.top - 0.13, 1)); pm.setMatrixAt(i, m4); });
      benches.forEach((f, i) => { q.setFromAxisAngle(up, f.ang); m4.compose(v.set(f.x, f.y, f.z), q, sc.set(1, 1, 1)); bm.setMatrixAt(i, m4); });
      pm.castShadow = false;
      g.add(pm, bm);
    }
  }

  private crowd: { people: Person[]; bodies: THREE.InstancedMesh; heads: THREE.InstancedMesh } | null = null;

  /**
   * Platform life: while a train stands at a station, people on the platform
   * edges walk to the doors and board (shrink away); once it leaves, new
   * passengers gradually arrive. `dwelling` holds stop indices with a train in.
   */
  animateCrowds(dwelling: ReadonlySet<number>, dt: number) {
    const c = this.crowd;
    if (!c) return;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    let changed = false;
    c.people.forEach((p, i) => {
      if (!p.edge) return;
      const train = dwelling.has(p.stop);
      const before = p.gone;
      p.gone = train ? Math.min(1, p.gone + dt * p.speed) : Math.max(0, p.gone - dt * 0.06);
      if (p.gone === before) return;
      changed = true;
      // Walk to the platform edge (0 to 0.35 of progress), then step aboard.
      const walk = Math.min(1, p.gone / 0.35);
      const u = p.u + (Math.sign(p.u) * 0.285 - p.u) * walk;
      const s = p.gone < 0.35 ? 1 : Math.max(0, 1 - (p.gone - 0.35) / 0.25);
      m4.compose(v.set(p.cx + p.nx * (u + p.lat), p.y, p.cz + p.nz * (u + p.lat)), q, sc.set(s, p.h * s, s));
      c.bodies.setMatrixAt(i, m4);
      c.heads.setMatrixAt(i, m4);
    });
    if (changed) c.bodies.instanceMatrix.needsUpdate = c.heads.instanceMatrix.needsUpdate = true;
  }

  /** Bulkhead: the hall cross-section with the tunnel opening cut out, facing along the track. */
  private endWall(d: number, mat: THREE.Material): THREE.Mesh {
    const L = this.sampler.length;
    const dd = Math.max(0, Math.min(L, d));
    const tmp = [0, 0, 0];
    this.sampler.at(dd, tmp);
    const outer = new THREE.Shape([new THREE.Vector2(-1.6, -0.42), new THREE.Vector2(1.6, -0.42), new THREE.Vector2(1.6, 1.25), new THREE.Vector2(-1.6, 1.25)]);
    outer.holes.push(new THREE.Path([new THREE.Vector2(-1.25, -0.3), new THREE.Vector2(-1.25, 1.05), new THREE.Vector2(1.25, 1.05), new THREE.Vector2(1.25, -0.3)].reverse()));
    const m = new THREE.Mesh(new THREE.ShapeGeometry(outer), mat);
    const lat = this.lI(dd);
    m.position.set(tmp[0] + Math.sin(tmp[2]) * lat, this.hI(dd), tmp[1] + Math.cos(tmp[2]) * lat);
    // Shape lies in its local XY plane; turn it so its X axis runs across the track.
    m.rotation.y = tmp[2] + Math.PI / 2;
    return m;
  }

  /**
   * Inside a tunnel: centre pillars between the tracks, wall lamps, cable trays,
   * a side walkway and emergency-exit signs. Instanced/merged, so cheap to draw.
   */
  private tunnelFurniture(g: THREE.Group, a: number, b: number, add: (geo: THREE.BufferGeometry, mat: THREE.Material, shadow?: boolean) => THREE.Mesh, lampMat: THREE.Material) {
    const stops = this.line.net.stops.map((s) => s.d * M);
    const nearStation = (d: number, pad: number) => stops.some((s) => Math.abs(s - d) < PLATFORM_LEN / 2 + pad);
    // Cable trays and the walkway run along both walls.
    const cable = new THREE.MeshLambertMaterial({ color: 0x2b3035 });
    const walk = new THREE.MeshLambertMaterial({ color: 0x8d949a });
    const rail = new THREE.MeshLambertMaterial({ color: 0xc9a227 });
    for (const sgn of [-1, 1]) {
      for (const y of [0.34, 0.42, 0.5]) {
        const x0 = sgn * 1.235, x1 = sgn * 1.2;
        add(this.sweep(a, b, [[Math.min(x0, x1), y], [Math.max(x0, x1), y], [Math.max(x0, x1), y + 0.025], [Math.min(x0, x1), y + 0.025]], true), cable);
      }
    }
    add(this.sweep(a, b, [[-1.25, 0.1], [-1.02, 0.1], [-1.02, 0.15], [-1.25, 0.15]], true), walk);
    add(this.sweep(a, b, [[-1.235, 0.36 - 0.1], [-1.225, 0.36 - 0.1], [-1.225, 0.27], [-1.235, 0.27]], true), rail);

    const ds: number[] = [];
    // Centre pillars every ~7 m (as in Tokyo's cut-and-cover subways), not inside stations.
    for (let d = a + 1; d < b - 1; d += 0.7) if (!nearStation(d, 1.2)) ds.push(d);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    const place = (mesh: THREE.InstancedMesh, list: [number, number, number, number][]) => {
      list.forEach(([d, off, y, rot], i) => {
        const p = this.frame(d);
        v.set(p.x + p.nx * (off + p.lat), p.y + y, p.z + p.nz * (off + p.lat));
        q.setFromAxisAngle(up, p.ang + rot);
        mesh.setMatrixAt(i, m4.compose(v, q, one));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      g.add(mesh);
    };
    if (this.line.mode === 'metro' && ds.length) {
      const pillar = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 1.36, 0.07).translate(0, 0.38, 0), new THREE.MeshLambertMaterial({ color: 0x9aa1a6 }), ds.length);
      place(pillar, ds.map((d) => [d, 0, 0, 0]));
      // Black-and-yellow safety band at the foot of each pillar.
      const foot = new THREE.InstancedMesh(new THREE.BoxGeometry(0.075, 0.12, 0.075).translate(0, 0.06, 0), new THREE.MeshBasicMaterial({ color: 0xd4a017 }), ds.length);
      place(foot, ds.map((d) => [d, 0, 0, 0]));
    }
    // Wall lamps every 25 m on both sides, staggered.
    const lamps: [number, number, number, number][] = [];
    for (let d = a + 0.5; d < b - 0.5; d += 2.5) if (!nearStation(d, 0.5)) { lamps.push([d, -1.22, 0.78, 0]); lamps.push([d + 1.25, 1.22, 0.78, 0]); }
    if (lamps.length) place(new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.03, 0.22), lampMat, lamps.length), lamps);
    // Green emergency-exit signs every ~300 m.
    const exits: [number, number, number, number][] = [];
    for (let d = a + 6; d < b - 6; d += 30) if (!nearStation(d, 2)) exits.push([d, -1.225, 0.62, 0]);
    if (exits.length) place(new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.05, 0.11), new THREE.MeshBasicMaterial({ color: 0x19c37d }), exits.length), exits);
  }

  buildRideMeshes(net: Network): THREE.Group {
    const g = new THREE.Group();
    this.group = g;
    const L = this.sampler.length;
    const rail = new THREE.MeshLambertMaterial({ color: 0x5d6368 });
    const concrete = new THREE.MeshLambertMaterial({ color: 0x69727a, side: THREE.DoubleSide });
    // Surfaces painted onto other surfaces get depth priority (no z-fighting / flicker).
    const decal = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 };
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff1d0, ...decal });
    const deckMat = new THREE.MeshLambertMaterial({ color: 0xc9cfd2 });
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, shadow = false) => {
      const m = new THREE.Mesh(geo, mat);
      m.receiveShadow = true;
      m.castShadow = shadow;
      g.add(m);
      return m;
    };
    const mono = this.line.mode === 'monorail';
    if (mono && this.line.id === 'MO') {
      // Straddle monorail: one concrete beam per direction.
      const beam = new THREE.MeshLambertMaterial({ color: 0xd3d6d2 });
      for (const t of [-TRACK_HALF, TRACK_HALF]) add(this.sweep(0, L, [[t - 0.04, -0.16], [t + 0.04, -0.16], [t + 0.04, 0], [t - 0.04, 0]], true), beam, true);
    } else if (mono) {
      // Rubber-tyred guideway (Yurikamome): concrete deck with guide walls.
      const deck = new THREE.MeshLambertMaterial({ color: 0xcfd3d0 });
      add(this.sweep(0, L, [[-1.0, -0.04], [1.0, -0.04], [1.0, 0], [-1.0, 0]], true), deck);
      for (const t of [-TRACK_HALF, TRACK_HALF]) for (const w of [-0.2, 0.2]) add(this.sweep(0, L, [[t + w - 0.015, 0], [t + w + 0.015, 0], [t + w + 0.015, 0.06], [t + w - 0.015, 0.06]], true), deck);
    } else {
      // Ballast with concrete sleepers (texture), then profiled rails with polished heads.
      add(this.sweep(0, L, [[-1.05, -0.06], [-0.95, 0], [0.95, 0], [1.05, -0.06]], false, 0, SLEEPER_TILE), sleeperMaterial());
      const railTop = new THREE.MeshBasicMaterial({ color: 0xd9dde0, ...decal });
      for (const t of [-TRACK_HALF, TRACK_HALF]) {
        for (const r of [-0.0535, 0.0535]) {
          const x = t + r;
          // Rail: web + head (4-point profile) with a polished running surface on top.
          add(this.sweep(0, L, [[x - 0.012, 0.006], [x + 0.012, 0.006], [x + 0.01, 0.035], [x - 0.01, 0.035]], true), rail);
          add(this.sweep(0, L, [[x - 0.01, 0.037], [x + 0.01, 0.037]]), railTop);
        }
      }
      // Overhead power: catenary masts and wires on JR/private lines; rigid conductor rail in most subway tunnels.
      const wire = new THREE.MeshBasicMaterial({ color: 0x2c3236 });
      const thirdRail = ['G', 'M', 'Mb'].includes(this.line.id);
      if (this.line.mode !== 'metro' || !thirdRail) {
        for (const t of [-TRACK_HALF, TRACK_HALF]) add(this.sweep(0, L, [[t - 0.0015, 0.53], [t + 0.0015, 0.53]]), wire);
      }
      if (this.line.mode !== 'metro') this.addMasts(g, L);
    }

    // Tunnels: concrete box seen from inside, with a lit strip along the ceiling.
    for (const [a, b] of this.tunnels) {
      const d0 = Math.max(0, a - 2), d1 = Math.min(L, b + 2);
      add(this.sweep(d0, d1, [[-1.25, -0.3], [-1.25, 1.05], [1.25, 1.05], [1.25, -0.3]], true), concrete);
      this.tunnelFurniture(g, a, b, add, lightMat);
      // Portals where the tunnel reaches the surface.
      for (const d of [a, b]) {
        if (d <= 1 || d >= L - 1) continue;
        const tmp = [0, 0, 0];
        this.sampler.at(d, tmp);
        const y = this.hI(d);
        if (y < -0.6) continue;
        const portal = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.6, 3.2), deckMat);
        const pl = this.lI(d);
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
        const y = this.hI(d);
        if (y < 0.4) continue;
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, y, 0.7), deckMat);
        const pl = this.lI(d);
        p.position.set(tmp[0] + Math.sin(tmp[2]) * pl, y / 2 - 0.15, tmp[1] + Math.cos(tmp[2]) * pl);
        p.rotation.y = tmp[2];
        p.castShadow = true;
        g.add(p);
      }
    }

    // Stations: lit underground halls or surface platforms with canopies.
    const hall = new THREE.MeshLambertMaterial({ color: 0xe9e6dd, side: THREE.DoubleSide });
    const platformMat = new THREE.MeshLambertMaterial({ color: 0xd8d4c8 });
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0xf6c744, ...decal });
    const band = new THREE.MeshBasicMaterial({ color: this.line.color, ...decal });
    const canopy = new THREE.MeshLambertMaterial({ color: 0xeef1f2 });
    const glassMat = new THREE.MeshBasicMaterial({ color: 0xa9cfe0, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
    const people: Person[] = [];
    const furniture: Furniture[] = [];
    let seed = this.line.id.split('').reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
    const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    let stopIndex = -1;
    for (const st of this.line.net.stops) {
      stopIndex++;
      const d = st.d * M;
      const station = net.station[st.station];
      if (!station) continue;
      const a = Math.max(0, d - PLATFORM_LEN / 2), b = Math.min(L, d + PLATFORM_LEN / 2);
      const underground = this.undergroundAt(d);
      // Island platform between the tracks.
      add(this.sweep(a, b, [[-0.3, 0], [-0.3, 0.13], [0.3, 0.13], [0.3, 0]], true), platformMat);
      add(this.sweep(a, b, [[-0.3, 0.136], [-0.26, 0.136]]), edgeMat);
      add(this.sweep(a, b, [[0.26, 0.136], [0.3, 0.136]]), edgeMat);
      if (underground) {
        add(this.sweep(a - 1, b + 1, [[-1.6, -0.42], [-1.6, 1.25], [1.6, 1.25], [1.6, -0.42]], true), hall);
        // End walls where the wide hall meets the narrower tunnel (no gaps to the outside).
        for (const de of [a - 1, b + 1]) g.add(this.endWall(de, hall));
        add(this.sweep(a - 1, b + 1, [[-1.59, 0.55], [-1.59, 0.62]]), band);
        add(this.sweep(a - 1, b + 1, [[1.59, 0.62], [1.59, 0.55]]), band);
        for (const off of [-0.5, 0.05, 0.6]) add(this.sweep(a, b, [[off - 0.04, 1.22], [off + 0.04, 1.22]]), lightMat);
      } else if (this.line.mode !== 'bus') {
        add(this.sweep(a, b, [[-0.34, 0.6], [0.34, 0.6], [0.34, 0.63], [-0.34, 0.63]], true), canopy, false);
      }
      // Name signs (~2 m wide), repeated: on the walls underground, hanging from the canopy above ground.
      const signMat = new THREE.MeshBasicMaterial({ map: this.sign(station.name, station.nameLocal, this.line.color), ...decal });
      const signGeo = new THREE.PlaneGeometry(0.42, 0.105);
      for (let ds = a + 2; ds < b - 1; ds += 4) {
        const p = this.frame(ds);
        for (const sideSign of [-1, 1]) {
          const plane = new THREE.Mesh(signGeo, signMat);
          const off = underground ? 1.585 * sideSign : 0.02 * sideSign;
          plane.position.set(p.x + p.nx * (off + p.lat), p.y + (underground ? 0.5 : 0.5), p.z + p.nz * (off + p.lat));
          plane.rotation.y = p.ang + (sideSign > 0 ? Math.PI : 0);
          g.add(plane);
        }
      }

      // Platform screen doors (most Tokyo subway lines): glass wall with door posts along both edges.
      const psd = this.line.mode === 'metro' && !['Mb'].includes(this.line.id);
      if (psd) {
        for (const e of [-0.285, 0.285]) {
          add(this.sweep(a + 0.4, b - 0.4, [[e, 0.13], [e, 0.27]]), glassMat);
          add(this.sweep(a + 0.4, b - 0.4, [[e - 0.006, 0.27], [e + 0.006, 0.27], [e + 0.006, 0.285], [e - 0.006, 0.285]], true), band);
        }
      }
      // Pillars and benches down the middle of the platform.
      for (let dp = a + 1.3; dp < b - 1; dp += 2.6) {
        const p = this.frame(dp);
        furniture.push({ x: p.x + p.nx * p.lat, y: p.y + 0.13, z: p.z + p.nz * p.lat, ang: p.ang, kind: 'pillar', top: underground ? 1.25 : 0.6 });
        if (Math.round(dp / 2.6) % 2) furniture.push({ x: p.x + p.nx * p.lat, y: p.y + 0.13, z: p.z + p.nz * p.lat, ang: p.ang, kind: 'bench', top: 0 });
      }
      // Passengers: queues near the doors on both edges, a few walking the middle.
      const crowd = Math.min(70, 18 + station.lines.length * 9);
      for (let k = 0; k < crowd; k++) {
        const dp = a + 0.6 + rand() * (b - a - 1.2);
        const p = this.frame(dp);
        const edge = rand() < 0.8;
        const u = edge ? (rand() < 0.5 ? -1 : 1) * (0.2 + rand() * 0.05) : (rand() - 0.5) * 0.28;
        people.push({ x: p.x + p.nx * (u + p.lat), y: p.y + 0.13, z: p.z + p.nz * (u + p.lat), c: PEOPLE[Math.floor(rand() * PEOPLE.length)], h: 0.9 + rand() * 0.2, stop: stopIndex, edge, nx: p.nx, nz: p.nz, u, lat: p.lat, cx: p.x, cz: p.z, gone: 0, speed: 0.25 + rand() * 0.5 });
      }
    }
    this.addCrowds(g, people, furniture);
    mergeByMaterial(g);
    return g;
  }
}

export const RIDE_CONST = { TUNNEL_Y, TRACK_HALF };

/**
 * Lines that run along the same corridor (shared tracks such as Fukutoshin /
 * Yūrakuchō, or parallel JR lines) would be drawn on top of each other. Each
 * line, sample by sample, takes the lowest lane slot not used by any parallel
 * line already placed nearby (including its own track elsewhere, e.g. the
 * Ōedo loop). Slots are widened along the track so a line is fully shifted
 * before it meets its neighbour, then eased so trains glide across.
 */
export function solveCorridors(tracks: TrackProfile[]) {
  const CELL = 2;
  const STEP_U = 1.7; // lane spacing (double track ±0.5 + train width + clearance)
  const MIN_SEP = 1.6; // closest two shifted centre lines may come
  const CANDS = [0, STEP_U, -STEP_U, 2 * STEP_U, -2 * STEP_U, 3 * STEP_U, -3 * STEP_U];
  const grid = new Map<string, { line: number; k: number; x: number; z: number; ang: number; y: number }[]>();
  const tmp = [0, 0, 0];
  const key = (x: number, z: number) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
  tracks.forEach((tr, li) => {
    const n = tr.lateral.length;
    const pts: [number, number, number][] = [];
    for (let k = 0; k < n; k++) { tr.sampler.at(k * STEP, tmp); pts.push([tmp[0], tmp[1], tmp[2]]); }
    // conflict[k][c]: candidate offset c at sample k comes too close to an already-placed parallel track.
    const conflict = pts.map(([x, z, a], k) => CANDS.map((u) => {
      const px = x + Math.sin(a) * u, pz = z + Math.cos(a) * u;
      const gx = Math.floor(px / CELL), gz = Math.floor(pz / CELL);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        for (const p of grid.get(`${gx + dx},${gz + dz}`) ?? []) {
          if (p.line === li && Math.abs(p.k - k) < 40) continue;
          if (Math.abs(Math.sin(p.ang - a)) > 0.5) continue; // crossing, not parallel
          if ((p.x - px) ** 2 + (p.z - pz) ** 2 < MIN_SEP * MIN_SEP) return true;
        }
      }
      return false;
    }));
    // Hold a lane through each contact: a candidate is usable at k only if free over ±R samples.
    const R = 14;
    const chosen = new Float32Array(n);
    let prev = 0;
    for (let k = 0; k < n; k++) {
      const free = (c: number) => { for (let m = Math.max(0, k - R); m <= Math.min(n - 1, k + R); m++) if (conflict[m][c]) return false; return true; };
      // Prefer staying in the current lane, then the centre, then nearest lanes.
      const prevIdx = CANDS.indexOf(prev);
      const order = [prevIdx, ...CANDS.map((_, c) => c).filter((c) => c !== prevIdx)];
      let pick = order.find(free);
      if (pick === undefined) pick = CANDS.map((_, c) => c).find((c) => !conflict[k][c]) ?? 0;
      chosen[k] = prev = CANDS[pick];
    }
    // Ease lane changes over ±6 samples (~90 m), then register the actual shifted positions.
    const E = 6;
    for (let k = 0; k < n; k++) {
      let sum = 0, c = 0;
      for (let m = Math.max(0, k - E); m <= Math.min(n - 1, k + E); m++) { sum += chosen[m]; c++; }
      tr.lateral[k] = sum / c;
    }
    const mine: { line: number; k: number; x: number; z: number; ang: number; y: number }[] = [];
    for (let k = 0; k < n; k++) {
      const [x, z, a] = pts[k];
      const u = tr.lateral[k];
      const px = x + Math.sin(a) * u, pz = z + Math.cos(a) * u;
      const kk = key(px, pz);
      const e = { line: li, k, x: px, z: pz, ang: a, y: tr.heightAtIndex(k) };
      mine.push(e);
      (grid.get(kk) ?? grid.set(kk, []).get(kk)!).push(e);
    }
    // Conflicts with already-placed lines at (nearly) the same height: find each
    // contiguous run and pass over it (or, underground, under it) on a flyover.
    const clash = new Int8Array(n); // 1 go up, -1 go down
    const other = new Float32Array(n); // height of the line we must clear
    for (let k = 0; k < n; k++) {
      const [x, z, a] = pts[k];
      const u = tr.lateral[k], px = x + Math.sin(a) * u, pz = z + Math.cos(a) * u, y = tr.heightAtIndex(k);
      const gx = Math.floor(px / CELL), gz = Math.floor(pz / CELL);
      for (let dx = -1; dx <= 1 && !clash[k]; dx++) for (let dz = -1; dz <= 1 && !clash[k]; dz++) {
        for (const p of grid.get(`${gx + dx},${gz + dz}`) ?? []) {
          if (p.line === li || Math.abs(p.y - y) > 0.75) continue;
          if ((p.x - px) ** 2 + (p.z - pz) ** 2 < 2.1 * 2.1) { clash[k] = y < -0.5 && p.y > y ? -1 : 1; other[k] = p.y; break; }
        }
      }
    }
    for (let k = 0; k < n;) {
      if (!clash[k]) { k++; continue; }
      let e = k;
      while (e + 1 < n && clash.slice(e + 1, Math.min(n, e + 7)).some(Boolean)) e++;
      // Clear what we cross by a full deck (~10 m) above (or below) ITS height, not ours:
      // a fixed lift left two viaducts only a few metres apart.
      // Go over or under, whichever is the smaller move (a line already high on a
      // flyover is easier to pass under than to climb over).
      let up = 0.95, down = 0.95;
      for (let m = k; m <= e; m++) if (clash[m]) {
        up = Math.max(up, other[m] + 1.0 - tr.heightAtIndex(m));
        down = Math.max(down, tr.heightAtIndex(m) - (other[m] - 1.0));
      }
      let dir = clash[k] as 1 | -1;
      if (dir > 0 && down < up) dir = -1;
      tr.addFlyover(Math.max(0, k - 3), Math.min(n - 1, e + 3), Math.min(dir > 0 ? up : down, 2.4), dir);
      k = e + 1;
    }
    // Later lines must see this line at its final height.
    for (const e of mine) e.y = tr.heightAtIndex(e.k);
  });
}

// ---------------------------------------------------------------- sleeper texture

const SLEEPER_TILE = 0.12; // 1.2 m of track per texture repeat (two sleepers)
let sleeperMat: THREE.MeshLambertMaterial | null = null;

/** Gravel ballast with concrete sleepers under both tracks (across = u, along = v). */
function sleeperMaterial(): THREE.MeshLambertMaterial {
  if (sleeperMat) return sleeperMat;
  const W = 512, H = 64;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d')!;
  x.fillStyle = '#8b9093';
  x.fillRect(0, 0, W, H);
  // Gravel speckle
  for (let i = 0; i < 2600; i++) {
    const g = 110 + Math.floor(Math.random() * 70);
    x.fillStyle = `rgb(${g},${g + 3},${g + 5})`;
    x.fillRect(Math.random() * W, Math.random() * H, 2, 2);
  }
  const toX = (u: number) => ((u + 1.05) / 2.1) * W;
  for (const t of [-0.5, 0.5]) {
    const x0 = toX(t - 0.115), x1 = toX(t + 0.115);
    // Tamped, darker bed under the track
    x.fillStyle = 'rgba(70,74,77,0.35)';
    x.fillRect(toX(t - 0.15), 0, toX(t + 0.15) - toX(t - 0.15), H);
    for (const y0 of [6, 6 + H / 2]) {
      x.fillStyle = '#9ea2a3';
      x.fillRect(x0, y0, x1 - x0, 12);
      x.fillStyle = '#7d8183';
      x.fillRect(x0, y0 + 10, x1 - x0, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  sleeperMat = new THREE.MeshLambertMaterial({ map: tex });
  return sleeperMat;
}

interface Person { x: number; y: number; z: number; c: number; h: number; stop: number; edge: boolean; nx: number; nz: number; u: number; lat: number; cx: number; cz: number; gone: number; speed: number }
interface Furniture { x: number; y: number; z: number; ang: number; kind: 'pillar' | 'bench'; top: number }
/** Clothing: mostly dark office wear, some colour. */
const PEOPLE = [0x23272c, 0x2c3138, 0x1f2a3a, 0x3a3f45, 0x23272c, 0x4b5057, 0x1c2530, 0xe9e6df, 0x8a6e52, 0x5d7a91, 0xb24a3c, 0x6a7f5a, 0xd8c7a5];

/**
 * Draw-call reduction: bakes every plain mesh's transform into its geometry
 * and merges meshes that share a material into one. A line's track, tunnels,
 * platforms and signs go from thousands of draw calls to a few dozen.
 */
function mergeByMaterial(g: THREE.Group) {
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const keep: THREE.Object3D[] = [];
  g.updateMatrixWorld(true);
  for (const child of [...g.children]) {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || (mesh as unknown as THREE.InstancedMesh).isInstancedMesh || Array.isArray(mesh.material)) { keep.push(child); continue; }
    const mat = mesh.material as THREE.Material;
    const hasMap = !!(mat as THREE.MeshBasicMaterial).map;
    let geo = mesh.geometry.clone().applyMatrix4(mesh.matrix);
    if (geo.index) geo = geo.toNonIndexed();
    for (const name of Object.keys(geo.attributes)) if (name !== 'position' && name !== 'normal' && !(hasMap && name === 'uv')) geo.deleteAttribute(name);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (hasMap && !geo.attributes.uv) { keep.push(child); continue; }
    (buckets.get(mat) ?? buckets.set(mat, []).get(mat)!).push(geo);
    mesh.geometry.dispose();
  }
  g.clear();
  for (const o of keep) g.add(o);
  for (const [mat, geos] of buckets) {
    const merged = mergeGeometries(geos, false);
    geos.forEach((x) => x.dispose());
    if (!merged) continue;
    const m = new THREE.Mesh(merged, mat);
    m.receiveShadow = true;
    m.castShadow = false;
    m.renderOrder = (mat as THREE.Material).transparent ? 2 : 0;
    g.add(m);
  }
}

/**
 * Depth levels for subway lines: greedy colouring of the "crosses or runs
 * alongside" graph, so any two subway lines that meet are on different levels.
 */
export function assignDepthLevels(lines: { id: string; mode: string; net: { path: [number, number][] } }[]): Map<string, number> {
  const metro = lines.filter((l) => l.mode === 'metro');
  const CELL = 40; // metres
  const cells = metro.map((l) => {
    const set = new Set<string>();
    const p = l.net.path;
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (CELL / 2)));
      for (let s = 0; s <= steps; s++) {
        const x = ax + ((bx - ax) * s) / steps, z = az + ((bz - az) * s) / steps;
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) set.add(`${Math.floor(x / CELL) + dx},${Math.floor(z / CELL) + dz}`);
      }
    }
    return set;
  });
  const meets = (a: number, b: number) => { for (const c of cells[a]) if (cells[b].has(c)) return true; return false; };
  const degree = metro.map((_, i) => metro.reduce((d, __, j) => d + (i !== j && meets(i, j) ? 1 : 0), 0));
  const order = metro.map((_, i) => i).sort((a, b) => degree[b] - degree[a]);
  const level = new Map<string, number>();
  const lv: number[] = [];
  for (const i of order) {
    const taken = new Set<number>();
    for (let j = 0; j < metro.length; j++) if (lv[j] !== undefined && meets(i, j)) taken.add(lv[j]);
    let c = 0; while (taken.has(c)) c++;
    lv[i] = c;
    level.set(metro[i].id, c);
  }
  return level;
}
