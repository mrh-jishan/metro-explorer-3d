import * as THREE from 'three';
import type { XZ } from '../core/projection';

type G = THREE.Object3D;
interface MatOpts { basic?: boolean; emissive?: number }

// ---------- shared primitives ----------
const matCache = new Map<string, THREE.Material>();
export function mat(color: number, { basic = false, emissive = 0 }: MatOpts = {}): THREE.Material {
  const key = `${color}|${basic}|${emissive}`;
  let m = matCache.get(key);
  if (!m) {
    m = basic
      ? new THREE.MeshBasicMaterial({ color })
      : new THREE.MeshLambertMaterial({ color, flatShading: true, emissive, emissiveIntensity: emissive ? 0.5 : 0 });
    matCache.set(key, m);
  }
  return m;
}

export const BOX = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const ROOF = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).translate(0, 0.5, 0);

function add(g: G, mesh: THREE.Mesh, cast = true): THREE.Mesh {
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

export function box(g: G, w: number, h: number, d: number, color: number, x = 0, y = 0, z = 0, opts?: MatOpts) {
  const m = new THREE.Mesh(BOX, mat(color, opts));
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  return add(g, m);
}

/** Hip roof (square pyramid) with base at y. */
export function roof(g: G, w: number, h: number, d: number, color: number, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(ROOF, mat(color));
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  return add(g, m);
}

export function cyl(g: G, rt: number, rb: number, h: number, color: number, x = 0, y = 0, z = 0, seg = 12) {
  const geo = new THREE.CylinderGeometry(rt, rb, h, seg).translate(0, h / 2, 0);
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(x, y, z);
  return add(g, m);
}

/** Square tapered section (axis-aligned). */
function taper(g: G, rt: number, rb: number, h: number, color: number, y: number) {
  const geo = new THREE.CylinderGeometry(rt * Math.SQRT2, rb * Math.SQRT2, h, 4).rotateY(Math.PI / 4).translate(0, h / 2, 0);
  const m = new THREE.Mesh(geo, mat(color));
  m.position.y = y;
  return add(g, m);
}

// ---------- water ----------
let waterMat: THREE.MeshLambertMaterial | undefined;
export function waterMaterial(): THREE.MeshLambertMaterial {
  if (waterMat) return waterMat;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#7fb6d6';
  ctx.fillRect(0, 0, 128, 128);
  const R = 32;
  // Seigaiha (wave) pattern
  for (let row = -1; row <= 8; row++) {
    const y = row * (R / 2);
    const off = row % 2 ? R : 0;
    for (let col = -1; col <= 3; col++) {
      const x = col * R * 2 + off;
      for (let k = 0; k < 4; k++) {
        const r = R - k * 8;
        ctx.beginPath();
        ctx.arc(x, y, r, Math.PI, 0);
        ctx.fillStyle = k % 2 ? '#8cc0dd' : '#7fb6d6';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.11, 0.11);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  waterMat = new THREE.MeshLambertMaterial({ map: tex });
  return waterMat;
}

// ---------- flat shapes ----------
export function shapeXZ(pts: XZ[]): THREE.Shape {
  return new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
}

export function flatMesh(shape: THREE.Shape, material: THREE.Material, y = 0.04): THREE.Mesh {
  const geo = new THREE.ShapeGeometry(shape, 24);
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, material);
  m.position.y = y;
  m.receiveShadow = true;
  return m;
}

export function smoothPath(pts: XZ[]): THREE.CatmullRomCurve3 {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  return curve;
}

/** Polygon outline of a ribbon of `width` following a curve. */
export function ribbonShape(curve: THREE.Curve<THREE.Vector3>, width: number): THREE.Shape {
  const n = Math.max(20, Math.round(curve.getLength() / 1.5));
  const left: XZ[] = [], right: XZ[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u);
    const nx = -t.z, nz = t.x;
    left.push([p.x + nx * width / 2, p.z + nz * width / 2]);
    right.push([p.x - nx * width / 2, p.z - nz * width / 2]);
  }
  return shapeXZ([...left, ...right.reverse()]);
}

// ---------- vehicles ----------
export function plane(color = 0x2f5d9e): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 4, 8).rotateZ(Math.PI / 2), mat(0xf7f7f7));
  body.position.y = 0.45;
  add(g, body);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), mat(0xf7f7f7));
  nose.position.set(2, 0.45, 0);
  add(g, nose);
  box(g, 1.1, 0.07, 4.4, 0xeef1f3, 0.1, 0.38, 0);
  box(g, 0.6, 0.9, 0.08, color, -1.75, 0.5, 0);
  box(g, 0.45, 0.06, 1.5, 0xeef1f3, -1.8, 0.55, 0);
  return g;
}

export function trainCar(body = 0xe9edef, stripe = 0x5ab33f, len = 2.6): THREE.Group {
  const g = new THREE.Group();
  box(g, len, 1.0, 1.0, body, 0, 0, 0);
  box(g, len + 0.02, 0.22, 1.02, stripe, 0, 0.42, 0);
  box(g, len * 0.85, 0.22, 1.03, 0x3d4a52, 0, 0.62, 0);
  return g;
}

export function shinkansenCar(nose = false): THREE.Group {
  const g = new THREE.Group();
  box(g, 3, 0.95, 1.0, 0xf8f8f8, 0, 0, 0);
  box(g, 3.02, 0.14, 1.02, 0x1f4fa8, 0, 0.3, 0);
  box(g, 2.6, 0.18, 1.03, 0x3d4a52, 0, 0.58, 0);
  if (nose) {
    const n = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2, 6).rotateZ(-Math.PI / 2), mat(0xf8f8f8));
    n.scale.y = 0.95;
    n.position.set(2.4, 0.42, 0);
    add(g, n);
  }
  return g;
}

// ---------- landmarks ----------
const SLATE = 0x3f5561, WOOD = 0x8b5e3c, GOLD = 0xd4a73a;

export type Params = Record<string, number | string | boolean>;
export type Archetype = (g: THREE.Group, water: THREE.Material, params: Params) => void;

const hex = (v: unknown, fallback: number) => (typeof v === 'string' ? parseInt(v.replace('#', ''), 16) : fallback);
const num = (v: unknown, fallback: number) => (typeof v === 'number' ? v : fallback);

/**
 * Reusable 3D designs for destinations. Each is built around the origin at
 * roughly 1 unit = 10 m and is placed/scaled by the engine from a ModelSpec.
 */
export const ARCHETYPES: Record<string, Archetype> = {
  'lattice-tower'(g, _w, p) {
    const RED = hex(p.color, 0xd8473a), WHITE = hex(p.bands, 0xf6f6f2);
    taper(g, 1.9, 3.3, 3.2, RED, 0);
    box(g, 4.2, 0.35, 4.2, 0xf1f1ee, 0, 0, 0);
    taper(g, 1.25, 1.9, 4, RED, 3.2);
    box(g, 2.7, 1.1, 2.7, WHITE, 0, 7.2, 0);
    taper(g, 0.72, 1.1, 3, RED, 8.3);
    taper(g, 0.55, 0.72, 1, WHITE, 11.3);
    box(g, 1.25, 0.6, 1.25, WHITE, 0, 12.3, 0);
    taper(g, 0.3, 0.5, 1.6, RED, 12.9);
    taper(g, 0.16, 0.3, 1.2, WHITE, 14.5);
    cyl(g, 0.05, 0.12, 2.6, RED, 0, 15.7, 0, 6);
  },

  'needle-tower'(g) {
    box(g, 7, 1.6, 4, 0xf0f2f2, 2.5, 0, 2);
    cyl(g, 1.1, 1.75, 11, 0xdfe8ee, 0, 0, 0, 6);
    for (let y = 2; y < 11; y += 2.2) cyl(g, 1.75 - y * 0.058, 1.78 - y * 0.058, 0.18, 0xa9bccb, 0, y, 0, 6);
    cyl(g, 1.95, 1.75, 1.4, 0x8fa9b8, 0, 11, 0, 16);
    cyl(g, 0.75, 1.0, 7, 0xdfe8ee, 0, 12.4, 0, 10);
    cyl(g, 1.15, 1.0, 0.9, 0x8fa9b8, 0, 19.4, 0, 16);
    cyl(g, 0.4, 0.7, 2.6, 0xdfe8ee, 0, 20.3, 0, 8);
    cyl(g, 0.06, 0.26, 5.2, 0xf4f4f4, 0, 22.9, 0, 6);
  },

  'temple-complex'(g) {
    box(g, 14, 0.16, 17, 0xe8675e, 0, 0, 0);
    // Main hall
    box(g, 6.4, 0.6, 4.8, 0xc7c9c5, 0, 0.16, -4);
    box(g, 5.4, 2.6, 3.9, 0xc8372d, 0, 0.76, -4);
    roof(g, 8, 2.6, 6.4, SLATE, 0, 3.3, -4);
    // Five-storey pagoda
    box(g, 2.4, 0.4, 2.4, 0xc7c9c5, 4.6, 0.16, 1);
    for (let i = 0; i < 5; i++) {
      const s = 2 - i * 0.24, y = 0.56 + i * 1.2;
      box(g, s * 0.8, 0.75, s * 0.8, 0xc8372d, 4.6, y, 1);
      roof(g, s * 1.35, 0.5, s * 1.35, SLATE, 4.6, y + 0.72, 1);
    }
    cyl(g, 0.05, 0.1, 1.8, GOLD, 4.6, 6.6, 1, 6);
    // Hozomon & Kaminarimon gates
    box(g, 3.6, 1.6, 1.2, 0xc8372d, 0, 0.16, 0.6);
    roof(g, 4.8, 1.0, 2.2, SLATE, 0, 1.76, 0.6);
    box(g, 3.2, 1.4, 1.1, 0xc8372d, 0, 0.16, 7.2);
    roof(g, 4.4, 0.9, 2.0, SLATE, 0, 1.56, 7.2);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), mat(0xd52b1e));
    lantern.scale.y = 1.35;
    lantern.position.set(0, 0.95, 7.85);
    add(g, lantern);
    // Nakamise shopping street
    for (let i = 0; i < 4; i++) {
      for (const sx of [-1.7, 1.7]) {
        box(g, 1.1, 0.75, 1.0, 0xf3e3c3, sx, 0.16, 5.6 - i * 1.15);
        box(g, 1.15, 0.12, 1.05, 0xb5352b, sx, 0.91, 5.6 - i * 1.15);
      }
    }
    cyl(g, 0.4, 0.5, 0.6, 0x5d5d5d, 0, 0.16, -1.2, 8);
  },

  shrine(g) {
    box(g, 12, 0.12, 10, 0xeee6d3, 0, 0, -2);
    box(g, 7.2, 0.5, 4.2, 0xd8cfbf, 0, 0.12, -3.8);
    box(g, 6.2, 2, 3.4, 0xf3ead6, 0, 0.62, -3.8);
    box(g, 6.25, 0.25, 3.45, 0x8a5a3b, 0, 2.4, -3.8);
    roof(g, 8.6, 1.9, 5.6, 0x5d8c78, 0, 2.62, -3.8);
    box(g, 3.2, 1.5, 1.0, 0xf3ead6, 0, 0.12, 1.6);
    roof(g, 4.2, 0.8, 1.9, 0x5d8c78, 0, 1.62, 1.6);
    box(g, 1.6, 0.08, 9, 0xe8dfc8, 0, 0, 7);
    // Grand torii
    for (const sx of [-2.4, 2.4]) cyl(g, 0.3, 0.36, 4.6, WOOD, sx, 0, 8, 10);
    box(g, 7, 0.45, 0.7, 0x6e4a2f, 0, 4.6, 8);
    box(g, 5.8, 0.32, 0.42, WOOD, 0, 3.7, 8);
  },

  'castle-keep'(g, water) {
    const outer = shapeXZ([[-11.5, -10.5], [11.5, -10.5], [11.5, 10.5], [-11.5, 10.5]]);
    outer.holes.push(new THREE.Path(([[-9, -8], [-9, 8], [9, 8], [9, -8]] as XZ[]).map(([x, z]) => new THREE.Vector2(x, -z))));
    g.add(flatMesh(outer, water, 0.05));
    box(g, 18, 0.5, 16, 0x9cc79a, 0, 0, 0);
    box(g, 7.4, 1.6, 6.2, 0xa7aca6, -1, 0.5, -1);
    box(g, 4.8, 1.6, 3.8, 0xfafaf7, -1, 2.1, -1);
    roof(g, 6.4, 1.1, 5.2, 0x35444d, -1, 3.7, -1);
    box(g, 3.2, 1.2, 2.4, 0xfafaf7, -1, 4.8, -1);
    roof(g, 4.4, 1.0, 3.4, 0x35444d, -1, 6.0, -1);
    box(g, 3.4, 0.9, 2.2, 0xf0ede4, 4.5, 0.5, 4);
    roof(g, 4.4, 0.7, 3, 0x35444d, 4.5, 1.4, 4);
    box(g, 2.6, 0.8, 1.8, 0xf0ede4, 4.8, 0.5, -4.5);
    roof(g, 3.4, 0.6, 2.6, 0x35444d, 4.8, 1.3, -4.5);
    // Nijubashi bridge
    box(g, 1.4, 0.3, 3, 0xbfc4bf, -10.2, 0.25, 4);
  },

  'scramble-crossing'(g) {
    const ROAD = 0x50575d;
    box(g, 22, 0.06, 5.2, ROAD, 0, 0.1, 0);
    box(g, 5.2, 0.06, 22, ROAD, 0, 0.1, 0);
    box(g, 8.5, 0.07, 8.5, ROAD, 0, 0.1, 0);
    const stripes = new THREE.Group();
    stripes.position.y = 0.17;
    const S = 0xf4f4f4;
    for (let i = -2; i <= 2; i++) {
      const o = i * 0.75;
      box(stripes, 0.38, 0.02, 1.6, S, o, 0, -4.3);
      box(stripes, 0.38, 0.02, 1.6, S, o, 0, 4.3);
      box(stripes, 1.6, 0.02, 0.38, S, -4.3, 0, o);
      box(stripes, 1.6, 0.02, 0.38, S, 4.3, 0, o);
    }
    for (const r of [Math.PI / 4, -Math.PI / 4]) {
      const d = new THREE.Group();
      d.rotation.y = r;
      for (let i = -4; i <= 4; i++) if (Math.abs(i) > 0) box(d, 0.34, 0.02, 1.3, S, i * 0.72, 0, 0);
      stripes.add(d);
    }
    g.add(stripes);
    // Corners
    box(g, 4.4, 0.15, 4.4, 0xd9d4c4, -6, 0, 6);
    box(g, 0.5, 0.55, 0.95, 0x6d5434, -5.4, 0.15, 5.4); // Hachiko
    box(g, 0.32, 0.4, 0.36, 0x6d5434, -5.4, 0.55, 5.85);
    box(g, 9, 3.2, 4, 0xe6e8e9, -11, 0, 6.5); // station building
    box(g, 4.8, 7, 4.8, 0x3b4248, -8, 0, -8);
    box(g, 3.8, 2.6, 0.1, 0x48b4e0, -8, 3.4, -5.55, { basic: true });
    box(g, 0.1, 2.6, 3.6, 0xf36f8b, -5.55, 3.4, -8, { basic: true });
    box(g, 5, 5.5, 5, 0xf3f3f1, 8, 0, -8);
    box(g, 3.4, 2.2, 0.1, 0xffc845, 8, 2.8, -5.45, { basic: true });
    cyl(g, 2.4, 2.4, 6.5, 0xd9dde0, 8, 0, 8, 16);
    box(g, 0.1, 2.0, 2.4, 0x7ad19a, 5.65, 3.5, 8, { basic: true });
    box(g, 4.5, 4, 4.5, 0xeef0ef, -8, 0, 8.5);

    // Pedestrians who scramble across
    const n = 46;
    const people = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.14, 0.55, 5).translate(0, 0.45, 0), mat(0x2b2f33), n);
    people.castShadow = true;
    const paths = [[[-4.3, -3.2], [-4.3, 3.2]], [[4.3, -3.2], [4.3, 3.2]], [[-3.2, -4.3], [3.2, -4.3]], [[-3.2, 4.3], [3.2, 4.3]], [[-3.5, -3.5], [3.5, 3.5]], [[3.5, -3.5], [-3.5, 3.5]]];
    const seeds = Array.from({ length: n }, (_, i) => ({
      p: paths[i % paths.length],
      flip: Math.random() < 0.5,
      speed: 1.1 + Math.random() * 0.6,
      jx: (Math.random() - 0.5) * 0.8,
      jz: (Math.random() - 0.5) * 0.8,
    }));
    const m4 = new THREE.Matrix4();
    g.add(people);
    g.userData.update = (t: number) => {
      // Signal cycle: 12 s for cars, 9 s scramble for pedestrians.
      const CYCLE = 21;
      const phase = t % CYCLE;
      const odd = Math.floor(t / CYCLE) % 2 === 1;
      const walk = Math.max(0, (phase - 12) / 9);
      seeds.forEach((s, i) => {
        const u = Math.min(1, walk * s.speed);
        const forward = s.flip !== odd;
        const [[ax, az], [bx, bz]] = forward ? s.p : [s.p[1], s.p[0]];
        m4.makeTranslation(ax + (bx - ax) * u + s.jx, 0.1, az + (bz - az) * u + s.jz);
        people.setMatrixAt(i, m4);
      });
      people.instanceMatrix.needsUpdate = true;
    };
  },

  'twin-tower'(g) {
    box(g, 11.5, 2.6, 7, 0xd9dee2, 0, 0, 1.2);
    for (const sx of [-1, 1]) {
      box(g, 3.6, 15, 4.2, 0xe3e7ea, sx * 2.4, 0, -0.5);
      box(g, 3.0, 3.6, 3.4, 0xd2d8dd, sx * 2.4, 15, -0.5);
      box(g, 2.2, 1.2, 2.2, 0xc5ccd2, sx * 2.4, 18.6, -0.5);
      for (const ox of [-0.9, 0.9]) box(g, 0.24, 14.6, 0.1, 0x7d8a93, sx * 2.4 + ox, 0.3, 1.62);
    }
    box(g, 1.4, 11, 3, 0xd9dee2, 0, 0, -0.5);
    box(g, 4.2, 9, 4.2, 0xd0d6da, 7.2, 0, -5.5);
    box(g, 3.6, 6.5, 3.6, 0xd6dbdf, -7, 0, -5);
  },

  'heritage-station'(g) {
    const BRICK = 0xb5523b;
    box(g, 3.2, 2.4, 18, BRICK, -3.6, 0, 0);
    box(g, 3.26, 0.26, 18.06, 0xf0ebe0, -3.6, 1.15, 0);
    box(g, 3.34, 0.3, 18.12, 0x48535a, -3.6, 2.4, 0);
    box(g, 3.8, 3.0, 3.2, BRICK, -3.8, 0, 0);
    roof(g, 4, 0.9, 3.4, 0x48535a, -3.8, 3, 0);
    for (const z of [-6.8, 6.8]) {
      cyl(g, 1.9, 1.9, 1.3, BRICK, -3.6, 2.4, z, 8);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1.95, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x3e4c55));
      dome.position.set(-3.6, 3.7, z);
      add(g, dome);
    }
    for (let i = 0; i < 5; i++) {
      box(g, 1.1, 0.55, 16, 0xdcdfe2, 0.6 + i * 1.9, 0, 0);
      box(g, 1.5, 0.14, 15, 0xf4f4f4, 0.6 + i * 1.9, 1.5, 0);
    }
    box(g, 6, 9, 3.5, 0xc3d3dc, 12, 0, -6); // Yaesu towers
    box(g, 6, 9, 3.5, 0xc3d3dc, 12, 0, 6);
  },

  'station-hall'(g) {
    box(g, 7, 0.5, 2.6, 0xe9eef0, 0, 0, 0);
    box(g, 6.6, 0.18, 3, 0x6dbb4c, 0, 1.4, 0);
    for (const x of [-2.6, 0, 2.6]) box(g, 0.15, 0.9, 0.15, 0x9aa5ab, x, 0.5, 0);
  },

  /** Drawn by the airports layer from real OSM data: only the label and pick remain. */
  none() {},

  airport(g, _water, p) {
    const big = !!p.big;
    const W = big ? 26 : 18, D = big ? 15 : 11;
    box(g, W, big ? 0.9 : 0.5, D, 0xf2c94c, 0, 0, 0);
    const top = big ? 0.9 : 0.5;
    box(g, W * 0.9, 0.06, 1.8, 0x5b6268, 0, top, D / 2 - 2.2);
    for (let x = -W * 0.4; x < W * 0.4; x += 1.8) box(g, 0.8, 0.02, 0.18, 0xffffff, x, top + 0.06, D / 2 - 2.2);
    box(g, W * 0.45, 1.6, 3, 0xf6f6f4, -W * 0.15, top, -D / 2 + 2.6);
    box(g, W * 0.47, 0.25, 3.3, 0xc4ced4, -W * 0.15, top + 1.6, -D / 2 + 2.6);
    cyl(g, 0.35, 0.45, 5, 0xeeeeee, W * 0.32, top, -D / 2 + 2.5, 8);
    cyl(g, 1.0, 0.8, 1.0, 0x6f8fa0, W * 0.32, top + 5, -D / 2 + 2.5, 8);
    const parked = [[-W * 0.3, -0.3], [-W * 0.05, -0.3]];
    parked.forEach(([x, z], i) => {
      const p = plane(i ? 0x2f5d9e : 0xc0392b);
      p.rotation.y = -Math.PI / 2;
      p.position.set(x, top, z);
      g.add(p);
    });
    const runner = plane(0x1e7a5a);
    runner.position.set(-W * 0.4, top, D / 2 - 2.2);
    g.add(runner);
    g.userData.update = (t: number) => {
      const T = 16, k = (t % T) / T;
      const x = -W * 0.42 + k * W * 1.6;
      const lift = Math.max(0, x - W * 0.1) * 0.35;
      runner.position.set(x, top + lift, D / 2 - 2.2);
      runner.rotation.z = lift > 0 ? 0.18 : 0;
      runner.visible = k < 0.92;
    };
  },

  'food-alley'(g) {
    box(g, 9.5, 0.06, 1.3, 0x6b5a4a, 0, 0.1, 0);
    for (let i = 0; i < 6; i++) {
      for (const sz of [-1.35, 1.35]) {
        const x = -3.6 + i * 1.45;
        box(g, 1.35, 1.3 + (i % 3) * 0.2, 1.3, i % 2 ? 0x7a4e2d : 0x94603a, x, 0, sz);
        box(g, 1.0, 0.3, 0.05, 0xf3eee4, x, 0.75, sz - Math.sign(sz) * 0.67);
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), mat(0xe8372b, { emissive: 0xe8372b }));
        l.scale.y = 1.4;
        l.position.set(x + 0.45, 1.1, sz - Math.sign(sz) * 0.72);
        add(g, l, false);
      }
    }
  },

  'neon-district'(g, _w, p) {
    const colors = p.palette === 'gold' ? [0xd4a73a, 0xf2e3b3, 0xb88a2a, 0xffffff] : [0xff5d8f, 0x4cc3ff, 0xffd23f, 0x8a5cff];
    [[-3, -2, 5], [0, -2.5, 7], [3, -2, 4.5], [-2.5, 2.5, 3.5], [2.5, 2.5, 4]].forEach(([x, z, h], i) => {
      box(g, 2.4, h, 2.4, 0xf2f2f0, x, 0, z);
      box(g, 0.1, h * 0.6, 1.8, colors[i % 4], x + 1.25, h * 0.25, z, { basic: true });
    });
  },
skyscraper(g, _w, p) {
    const H = num(p.height, 20), W = num(p.width, 6), C = hex(p.color, 0xb9cdd8);
    box(g, W + 3, 1.2, W + 3, 0xe9ecee, 0, 0, 0);
    box(g, W, H * 0.62, W, C, 0, 1.2, 0);
    box(g, W * 0.86, H * 0.25, W * 0.86, C, 0, 1.2 + H * 0.62, 0);
    box(g, W * 0.7, H * 0.1, W * 0.7, 0x8fa5b3, 0, 1.2 + H * 0.87, 0);
    for (const o of [-W * 0.3, 0, W * 0.3]) box(g, 0.18, H * 0.85, 0.1, 0x6e8494, o, 1.4, W / 2 + 0.02);
    if (p.crown) cyl(g, 0.08, 0.2, 3, 0xdfe6ea, 0, 1.2 + H * 0.97, 0, 6);
  },

  'dome-stadium'(g) {
    box(g, 26, 0.2, 26, 0xe7e2d6, 0, 0, 0);
    cyl(g, 10.5, 11, 2.4, 0xd9dde0, 0, 0.2, 0, 24);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(10.6, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xf4f6f7));
    dome.scale.y = 0.32;
    dome.position.y = 2.6;
    dome.castShadow = dome.receiveShadow = true;
    g.add(dome);
    // Roller coaster loop next door
    const track = new THREE.Mesh(new THREE.TorusGeometry(3, 0.18, 6, 32), mat(0xe2483d));
    track.position.set(11, 3.4, -9);
    track.castShadow = true;
    g.add(track);
    box(g, 6, 3, 4, 0xffffff, 12, 0, -3);
  },

  'suspension-bridge'(g) {
    const L = 40, deck = 3.2;
    box(g, L, 0.5, 2.6, 0xe9ecee, 0, deck, 0);
    for (const x of [-L * 0.22, L * 0.22]) {
      for (const z of [-1.2, 1.2]) box(g, 0.7, 12.6, 0.7, 0xf4f4f2, x, 0, z);
      box(g, 0.8, 0.6, 3.2, 0xf4f4f2, x, 11, 0);
    }
    // Main cables as sagging catenaries
    for (const z of [-1.3, 1.3]) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 40; i++) {
        const x = -L / 2 + (i / 40) * L;
        const inMain = Math.abs(x) <= L * 0.22;
        const y = inMain ? deck + 1 + 9.5 * (x / (L * 0.22)) ** 2 : deck + 10.5 - (Math.abs(x) - L * 0.22) * 0.9;
        pts.push(new THREE.Vector3(x, Math.max(deck + 0.6, y), z));
      }
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.09, 4), mat(0xdfe3e6));
      g.add(tube);
    }
    for (const x of [-L / 2, L / 2]) box(g, 3, deck, 3.2, 0xcfd6da, x, 0, 0);
  },

  /** Generic theme park: plaza, lake, ring of colourful pavilions, a spired centrepiece and a coaster. */
  'theme-park'(g, water, p) {
    const accent = hex(p.accent, 0x5b8fd6);
    box(g, 60, 0.15, 50, 0xe8e0cf, 0, 0, 0);
    const lake = new THREE.Mesh(new THREE.CircleGeometry(9, 28).rotateX(-Math.PI / 2), water);
    lake.position.set(-14, 0.2, 10);
    g.add(lake);
    // Centrepiece: tiered tower with spires (not modelled on any real building).
    box(g, 9, 3, 9, 0xf3efe6, 0, 0.15, -4);
    cyl(g, 2.6, 3, 6, 0xf3efe6, 0, 3.15, -4, 8);
    const spire = (x: number, z: number, h: number, r: number) => {
      cyl(g, r, r, h, 0xf3efe6, x, 3.15, z, 8);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r * 1.4, h * 0.6, 8), mat(accent));
      cone.position.set(x, 3.15 + h + h * 0.3, z - 4 - 0);
      cone.position.z = z;
      g.add(cone);
    };
    spire(0, -4, 7, 1.2);
    for (const [x, z] of [[-3.6, -7.6], [3.6, -7.6], [-3.6, -0.4], [3.6, -0.4]]) spire(x, z, 3.2, 0.7);
    // Pavilions around the plaza
    const colors = [0xf2b84b, 0xe8705a, 0x7ec4a8, 0x9a8fd6, 0xf5d36b, 0x6bb7e8];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2, r = 20 + (i % 3) * 3;
      const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.8;
      box(g, 4 + (i % 2) * 2, 2 + (i % 3), 4, colors[i % colors.length], x, 0.15, z);
    }
    // Coaster loop
    const track = new THREE.Mesh(new THREE.TorusGeometry(4, 0.22, 6, 40), mat(0xd8473a));
    track.position.set(18, 4.5, -14);
    track.rotation.y = 0.6;
    g.add(track);
    num(p.size, 1);
  },
};
